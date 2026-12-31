package id.pandawa.backend.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HexFormat;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import id.pandawa.backend.exception.TooManyRequestsException;
import lombok.extern.slf4j.Slf4j;

/**
 * Pembatas percobaan login & registrasi yang disimpan di database (tabel {@code auth_attempt}, PP-06): bertahan
 * saat backend restart dan berlaku sama untuk semua instance backend.
 * <p>
 * Dua jenis aturan (lihat {@link Rule}):
 * <ul>
 * <li><b>Jendela</b> - maksimal N percobaan per jendela waktu, lalu ditolak sampai jendela berakhir (registrasi per IP,
 * login gagal per IP).</li>
 * <li><b>Penundaan progresif</b> - setelah N gagal, setiap kegagalan berikutnya menunda percobaan selanjutnya
 * 2x lebih lama (mis. 30 dtk, 1 mnt, 2 mnt, ... maks. 15 mnt). Dipakai untuk akun, menggantikan penguncian keras
 * "5x gagal = terkunci 15 menit" yang bisa dipakai orang lain untuk mengunci akun admin/member.</li>
 * </ul>
 * Pencatatan kegagalan berjalan di transaksi tersendiri (REQUIRES_NEW), sehingga tetap tersimpan walau transaksi
 * pemanggil (mis. login yang read-only atau yang dibatalkan karena password salah) di-rollback.
 */
@Slf4j
@Component
public class AttemptLimiter {

	/** Baris yang tidak tersentuh selama ini (dan tidak sedang memblokir) dihapus. Lebih lama dari jendela terpanjang. */
	static final Duration RETENTION = Duration.ofDays(1);

	/**
	 * Aturan pembatas. {@code baseDelay == null} = aturan jendela ({@code limit} percobaan per {@code window});
	 * selain itu penundaan progresif mulai kegagalan ke-{@code limit}: baseDelay x 2^(gagal - limit), maks. maxDelay.
	 * Hitungan kembali ke 0 bila {@code window} sejak kegagalan pertama sudah lewat.
	 */
	public record Rule(String scope, int limit, Duration window, Duration baseDelay, Duration maxDelay) {

		public static Rule window(String scope, int limit, Duration window) {
			return new Rule(scope, limit, window, null, null);
		}

		public static Rule progressive(String scope, int freeAttempts, Duration window, Duration baseDelay, Duration maxDelay) {
			return new Rule(scope, freeAttempts, window, baseDelay, maxDelay);
		}

		boolean isProgressive() {
			return baseDelay != null;
		}

		/** Lama penundaan setelah kegagalan ke-{@code attempts} (0 = belum ditunda). */
		Duration delayAfter(int attempts) {
			if (!isProgressive() || attempts < limit) return Duration.ZERO;
			int doublings = Math.min(attempts - limit, 30);
			Duration delay = baseDelay.multipliedBy(1L << doublings);
			return delay.compareTo(maxDelay) > 0 ? maxDelay : delay;
		}
	}

	private record State(Instant windowStart, int attempts, Instant blockedUntil) {
	}

	private final JdbcTemplate jdbc;
	private final TransactionTemplate newTransaction;
	private final Clock clock;

	@Autowired
	public AttemptLimiter(JdbcTemplate jdbc, PlatformTransactionManager transactionManager) {
		this(jdbc, transactionManager, Clock.systemUTC());
	}

	AttemptLimiter(JdbcTemplate jdbc, PlatformTransactionManager transactionManager, Clock clock) {
		this.jdbc = jdbc;
		this.newTransaction = new TransactionTemplate(transactionManager);
		this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.clock = clock;
	}

	/** Tolak (429 + Retry-After) bila kunci ini sedang ditunda / sudah mencapai batas jendelanya. */
	public void check(Rule rule, String key, String message) {
		Instant now = clock.instant();
		State s = load(rule, key);
		if (s == null) return;
		Instant until = null;
		if (rule.isProgressive()) {
			if (s.blockedUntil() != null && s.blockedUntil().isAfter(now)) until = s.blockedUntil();
		} else if (s.windowStart().plus(rule.window()).isAfter(now) && s.attempts() >= rule.limit()) {
			until = s.windowStart().plus(rule.window());
		}
		if (until != null) {
			Duration remaining = Duration.between(now, until);
			// Dibulatkan ke atas: klien yang menunggu sesuai Retry-After tidak ditolak lagi
			long seconds = Math.max(1, remaining.toSeconds() + (remaining.toNanosPart() > 0 ? 1 : 0));
			throw new TooManyRequestsException(message + " Coba lagi dalam " + describe(seconds) + ".", seconds);
		}
	}

	/** Catat satu percobaan (gagal) untuk kunci ini; tersimpan walau transaksi pemanggil di-rollback. */
	public void record(Rule rule, String key) {
		Instant now = clock.instant();
		OffsetDateTime nowTs = ts(now);
		OffsetDateTime windowCutoff = ts(now.minus(rule.window()));
		String hash = keyHash(rule, key);
		newTransaction.executeWithoutResult(tx -> {
			Integer attempts = jdbc.queryForObject("""
					INSERT INTO auth_attempt (key_hash, scope, window_start, attempts, blocked_until, updated_at)
					VALUES (?, ?, ?, 1, NULL, ?)
					ON CONFLICT (key_hash) DO UPDATE SET
					    attempts      = CASE WHEN auth_attempt.window_start <= ? THEN 1 ELSE auth_attempt.attempts + 1 END,
					    window_start  = CASE WHEN auth_attempt.window_start <= ? THEN EXCLUDED.window_start ELSE auth_attempt.window_start END,
					    blocked_until = CASE WHEN auth_attempt.window_start <= ? THEN NULL ELSE auth_attempt.blocked_until END,
					    updated_at    = EXCLUDED.updated_at
					RETURNING attempts""", Integer.class, hash, rule.scope(), nowTs, nowTs, windowCutoff, windowCutoff, windowCutoff);
			Duration delay = rule.delayAfter(attempts == null ? 0 : attempts);
			if (!delay.isZero()) {
				jdbc.update("UPDATE auth_attempt SET blocked_until = ? WHERE key_hash = ?", ts(now.plus(delay)), hash);
			}
		});
	}

	/** Hapus catatan, mis. setelah login berhasil. */
	public void reset(Rule rule, String key) {
		String hash = keyHash(rule, key);
		newTransaction.executeWithoutResult(tx -> jdbc.update("DELETE FROM auth_attempt WHERE key_hash = ?", hash));
	}

	/** Bersihkan baris lama tiap hari 04:15 WIB (idempoten, aman bila beberapa instance menjalankannya). */
	@Scheduled(cron = "0 15 4 * * *", zone = "Asia/Jakarta")
	public void purgeExpired() {
		Instant now = clock.instant();
		int deleted = jdbc.update("DELETE FROM auth_attempt WHERE updated_at < ? AND (blocked_until IS NULL OR blocked_until < ?)",
				ts(now.minus(RETENTION)), ts(now));
		if (deleted > 0) log.info("Pembatas percobaan: {} catatan lama dihapus", deleted);
	}

	private State load(Rule rule, String key) {
		List<State> rows = jdbc.query("SELECT window_start, attempts, blocked_until FROM auth_attempt WHERE key_hash = ?",
				(rs, i) -> new State(rs.getObject(1, OffsetDateTime.class).toInstant(), rs.getInt(2),
						rs.getObject(3, OffsetDateTime.class) == null ? null : rs.getObject(3, OffsetDateTime.class).toInstant()),
				keyHash(rule, key));
		return rows.isEmpty() ? null : rows.get(0);
	}

	/** SHA-256 hex dari "scope|key": email / username / IP tidak disimpan polos di database. */
	public static String keyHash(Rule rule, String key) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest((rule.scope() + "|" + key).getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	static String describe(long seconds) {
		if (seconds < 60) return seconds + " detik";
		return ((seconds + 59) / 60) + " menit";
	}

	private static OffsetDateTime ts(Instant instant) {
		return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
	}
}
