package id.pandawa.backend.push;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import id.pandawa.backend.push.PushService.PushMessage;
import id.pandawa.backend.push.PushService.Target;

/**
 * Akses tabel push_outbox (lihat V49__push_outbox.sql). Memakai JdbcTemplate agar ikut transaksi JPA yang
 * sedang berjalan (saat enqueue) dan agar klaim batch bisa memakai {@code FOR UPDATE SKIP LOCKED}.
 */
@Repository
public class PushOutbox {

	/** Push yang belum terkirim setelah selama ini dianggap basi (sama dengan header TTL ke layanan push). */
	public static final Duration MESSAGE_TTL = Duration.ofDays(1);

	public static final String PENDING = "PENDING";
	public static final String SENDING = "SENDING";
	public static final String SENT = "SENT";
	public static final String FAILED = "FAILED";

	/** Satu baris yang sudah diklaim worker; target null bila langganannya sudah dihapus. */
	public record Claimed(long id, int attempts, Instant createdAt, Target target, PushMessage message) {
	}

	private static final RowMapper<Claimed> CLAIMED = (rs, i) -> {
		long subscriptionId = rs.getLong("subscription_id");
		boolean hasTarget = !rs.wasNull() && rs.getString("endpoint") != null;
		Target target = hasTarget ? new Target(subscriptionId, rs.getString("endpoint"), rs.getString("p256dh"), rs.getString("auth")) : null;
		return new Claimed(rs.getLong("id"), rs.getInt("attempts"), rs.getTimestamp("created_at").toInstant(), target,
				new PushMessage(rs.getLong("member_id"), rs.getString("title"), rs.getString("body"), rs.getString("url"), rs.getString("tag")));
	};

	private final JdbcTemplate jdbc;

	public PushOutbox(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Satu baris per perangkat setiap member penerima. Ikut transaksi pemanggil (notifikasi lonceng), jadi
	 * notifikasi yang batal tidak menghasilkan push. Hasil = jumlah baris yang dibuat.
	 */
	public int enqueue(List<PushMessage> messages) {
		if (messages.isEmpty()) return 0;
		int[][] counts = jdbc.batchUpdate("""
				INSERT INTO push_outbox (subscription_id, member_id, title, body, url, tag)
				SELECT s.id, s.member_id, ?, ?, ?, ? FROM push_subscription s WHERE s.member_id = ?""",
				messages, 200, (ps, m) -> {
					ps.setString(1, cut(m.title(), 200));
					ps.setString(2, cut(m.body(), 1000));
					ps.setString(3, cut(m.url(), 500));
					ps.setString(4, cut(m.tag(), 50));
					ps.setLong(5, m.memberId());
				});
		int total = 0;
		for (int[] batch : counts) {
			for (int c : batch) total += Math.max(c, 0);
		}
		return total;
	}

	/**
	 * Klaim maksimal {@code limit} baris yang jatuh tempo: PENDING dengan next_attempt_at sudah lewat, atau SENDING
	 * yang lease-nya habis (instance sebelumnya mati di tengah pengiriman). {@code SKIP LOCKED} membuat beberapa
	 * instance backend tidak pernah mengklaim baris yang sama. Klaim langsung di-commit (auto-commit) dan
	 * menaikkan attempts; nilai attempts dipakai sebagai token saat mencatat hasil.
	 */
	public List<Claimed> claim(int limit, Duration lease) {
		return jdbc.query("""
				WITH due AS (
				    SELECT id FROM push_outbox
				    WHERE (status = 'PENDING' AND next_attempt_at <= now())
				       OR (status = 'SENDING' AND locked_until < now())
				    ORDER BY next_attempt_at, id
				    LIMIT ?
				    FOR UPDATE SKIP LOCKED
				), claimed AS (
				    UPDATE push_outbox o
				    SET status = 'SENDING', attempts = o.attempts + 1, locked_until = now() + make_interval(secs => ?),
				        updated_at = now()
				    FROM due WHERE o.id = due.id
				    RETURNING o.*
				)
				SELECT c.id, c.attempts, c.created_at, c.subscription_id, c.member_id, c.title, c.body, c.url, c.tag,
				       s.endpoint, s.p256dh, s.auth
				FROM claimed c LEFT JOIN push_subscription s ON s.id = c.subscription_id
				ORDER BY c.next_attempt_at, c.id""", CLAIMED, limit, (double) lease.toSeconds());
	}

	/** Catat terkirim. False bila baris sudah tidak dipegang klaim ini (lease habis & diklaim instance lain). */
	public boolean markSent(Claimed row, int statusCode) {
		return jdbc.update("""
				UPDATE push_outbox SET status = 'SENT', sent_at = now(), updated_at = now(), locked_until = NULL,
				    last_status_code = ?, last_error = NULL
				WHERE id = ? AND status = 'SENDING' AND attempts = ?""", statusCode, row.id(), row.attempts()) == 1;
	}

	/** Jadwalkan ulang (error sementara). */
	public boolean markRetry(Claimed row, Integer statusCode, String error, Instant nextAttemptAt) {
		return jdbc.update("""
				UPDATE push_outbox SET status = 'PENDING', next_attempt_at = ?, updated_at = now(), locked_until = NULL,
				    last_status_code = ?, last_error = ?
				WHERE id = ? AND status = 'SENDING' AND attempts = ?""",
				Timestamp.from(nextAttemptAt), statusCode, cut(error, 300), row.id(), row.attempts()) == 1;
	}

	/** Gagal permanen dengan alasan. */
	public boolean markFailed(Claimed row, Integer statusCode, String error) {
		return jdbc.update("""
				UPDATE push_outbox SET status = 'FAILED', updated_at = now(), locked_until = NULL,
				    last_status_code = ?, last_error = ?
				WHERE id = ? AND status = 'SENDING' AND attempts = ?""", statusCode, cut(error, 300), row.id(), row.attempts()) == 1;
	}

	/** Hapus baris selesai (SENT/FAILED) yang lebih tua dari {@code retention}, per potongan agar tidak mengunci lama. */
	public int deleteFinishedOlderThan(Duration retention, int chunk) {
		int total = 0;
		int deleted;
		do {
			deleted = jdbc.update("""
					DELETE FROM push_outbox WHERE id IN (
					    SELECT id FROM push_outbox
					    WHERE status IN ('SENT', 'FAILED') AND updated_at < now() - make_interval(secs => ?)
					    LIMIT ?)""", (double) retention.toSeconds(), chunk);
			total += deleted;
		} while (deleted == chunk);
		return total;
	}

	/** Jumlah baris yang masih menunggu (PENDING + SENDING), untuk log/metrik internal. */
	public long backlog() {
		Long n = jdbc.queryForObject("SELECT count(*) FROM push_outbox WHERE status IN ('PENDING', 'SENDING')", Long.class);
		return n == null ? 0 : n;
	}

	private static String cut(String s, int max) {
		return s == null || s.length() <= max ? s : s.substring(0, max);
	}
}
