package id.pandawa.backend.push;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.net.URI;
import java.net.http.HttpTimeoutException;
import java.security.KeyPair;
import java.security.SecureRandom;
import java.security.interfaces.ECPublicKey;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;

import id.pandawa.backend.push.PushService.PushMessage;
import io.micrometer.core.instrument.MeterRegistry;

/**
 * PP-17: push dicatat di outbox dalam transaksi notifikasi lalu dikirim worker; error sementara di-retry sampai batas;
 * 404/410 menghapus langganan; outbox bertahan setelah "restart". Layanan push disimulasikan lewat mock PushTransport.
 * Worker terjadwal dimatikan (app.push.worker.enabled=false) agar test memanggil processBatch() sendiri.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.push.worker.enabled=false",
		"app.push.max-attempts=3" })
@ActiveProfiles("dev")
class PushOutboxIntegrationTest {

	@MockitoBean
	private PushTransport transport;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private TransactionTemplate tx;
	@Autowired
	private PushService pushService;
	@Autowired
	private PushOutbox outbox;
	@Autowired
	private PushOutboxWorker worker;
	@Autowired
	private MeterRegistry meters;

	private Long memberId;
	private Long subscriptionId;

	@BeforeEach
	void setUp() throws Exception {
		// Baris outbox lain (mis. dari test lain) jangan ikut diproses
		jdbc.update("UPDATE push_outbox SET status = 'FAILED', last_error = 'dibersihkan test' WHERE status IN ('PENDING', 'SENDING')");
		String tag = UUID.randomUUID().toString().substring(0, 8);
		memberId = jdbc.queryForObject("""
				INSERT INTO member (full_name, address, phone, birth_date, email, status)
				VALUES ('Uji Push', 'Jl. Uji', '0800', DATE '2000-01-01', ?, 'ACTIVE') RETURNING id""", Long.class,
				"push-" + tag + "@uji.local");
		KeyPair device = WebPushCrypto.generateKeyPair();
		byte[] auth = new byte[16];
		new SecureRandom().nextBytes(auth);
		subscriptionId = jdbc.queryForObject("""
				INSERT INTO push_subscription (member_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?) RETURNING id""", Long.class,
				memberId, "https://fcm.googleapis.com/fcm/send/uji-" + tag,
				WebPushCrypto.b64(WebPushCrypto.rawPublic((ECPublicKey) device.getPublic())), WebPushCrypto.b64(auth));
	}

	@AfterEach
	void tearDown() {
		jdbc.update("DELETE FROM member WHERE id = ?", memberId); // cascade: langganan & outbox
	}

	private PushMessage message() {
		return new PushMessage(memberId, "Absensi dibuka", "Halo \"Uji\"", "/absensi", "ATTENDANCE_OPEN");
	}

	private void enqueueInTransaction() {
		tx.executeWithoutResult(s -> pushService.enqueue(List.of(message())));
	}

	private Map<String, Object> row() {
		return jdbc.queryForMap("SELECT * FROM push_outbox WHERE member_id = ?", memberId);
	}

	private void respond(int status) throws Exception {
		when(transport.post(any(), any(), any(), any())).thenReturn(new PushTransport.Response(status, "", null));
	}

	private void makeDue() {
		jdbc.update("UPDATE push_outbox SET next_attempt_at = now() WHERE member_id = ? AND status = 'PENDING'", memberId);
	}

	@Test
	void enqueuedInTransactionThenSent() throws Exception {
		double sentBefore = meters.counter("pandawa.push.delivery", "outcome", "sent").count();
		respond(201);
		enqueueInTransaction();

		Map<String, Object> pending = row();
		assertThat(pending.get("status")).isEqualTo("PENDING");
		assertThat(pending.get("subscription_id")).isEqualTo(subscriptionId);
		assertThat(pending.get("title")).isEqualTo("Absensi dibuka");

		assertThat(worker.processBatch()).isEqualTo(1);

		Map<String, Object> done = row();
		assertThat(done.get("status")).isEqualTo("SENT");
		assertThat(done.get("attempts")).isEqualTo(1);
		assertThat(done.get("sent_at")).isNotNull();
		assertThat(jdbc.queryForObject("SELECT last_success_at FROM push_subscription WHERE id = ?", Object.class, subscriptionId)).isNotNull();
		verify(transport).post(any(URI.class), any(), any(), any(Duration.class));
		assertThat(meters.counter("pandawa.push.delivery", "outcome", "sent").count()).isEqualTo(sentBefore + 1);
		// Sudah terkirim: tidak dikirim ulang
		assertThat(worker.processBatch()).isZero();
	}

	@Test
	void rolledBackNotificationProducesNoPush() {
		tx.executeWithoutResult(s -> {
			pushService.enqueue(List.of(message()));
			s.setRollbackOnly();
		});
		assertThat(jdbc.queryForObject("SELECT count(*) FROM push_outbox WHERE member_id = ?", Long.class, memberId)).isZero();
	}

	@Test
	void transientErrorsAreRetriedThenStopAtLimit() throws Exception {
		when(transport.post(any(), any(), any(), any()))
				.thenThrow(new HttpTimeoutException("timeout"))
				.thenReturn(new PushTransport.Response(429, "slow down", "60"))
				.thenReturn(new PushTransport.Response(503, "unavailable", null));
		enqueueInTransaction();

		worker.processBatch();
		Map<String, Object> first = row();
		assertThat(first.get("status")).isEqualTo("PENDING");
		assertThat(first.get("attempts")).isEqualTo(1);
		assertThat((String) first.get("last_error")).contains("Timeout");
		// Backoff: belum jatuh tempo, worker tidak mengirim lagi
		assertThat(worker.processBatch()).isZero();

		makeDue();
		worker.processBatch();
		Map<String, Object> second = row();
		assertThat(second.get("status")).isEqualTo("PENDING");
		assertThat(second.get("last_status_code")).isEqualTo(429);
		// Jeda percobaan ke-2 = max(backoff 30 dtk x 4 = 2 menit, Retry-After 60 dtk) = 2 menit
		assertThat(jdbc.queryForObject("SELECT next_attempt_at > now() + interval '100 seconds' FROM push_outbox WHERE member_id = ?",
				Boolean.class, memberId)).isTrue();

		makeDue();
		worker.processBatch();
		Map<String, Object> last = row();
		assertThat(last.get("status")).isEqualTo("FAILED");
		assertThat(last.get("attempts")).isEqualTo(3);
		assertThat(last.get("last_status_code")).isEqualTo(503);
		assertThat((String) last.get("last_error")).startsWith("Batas 3 percobaan habis");

		makeDue();
		assertThat(worker.processBatch()).isZero();
		verify(transport, times(3)).post(any(), any(), any(), any());
		// Langganan tetap ada (error sementara bukan alasan menghapus)
		assertThat(jdbc.queryForObject("SELECT count(*) FROM push_subscription WHERE id = ?", Long.class, subscriptionId)).isEqualTo(1);
	}

	@Test
	void goneSubscriptionIsRemoved() throws Exception {
		respond(410);
		enqueueInTransaction();
		enqueueInTransaction(); // push kedua untuk perangkat yang sama
		worker.processBatch();

		assertThat(jdbc.queryForObject("SELECT count(*) FROM push_subscription WHERE id = ?", Long.class, subscriptionId)).isZero();
		List<Map<String, Object>> rows = jdbc.queryForList("SELECT * FROM push_outbox WHERE member_id = ? ORDER BY id", memberId);
		assertThat(rows).hasSize(2).allSatisfy(r -> {
			assertThat(r.get("status")).isEqualTo("FAILED");
			assertThat(r.get("subscription_id")).isNull(); // jejak tetap ada walau langganan dihapus
		});
		assertThat(rows.stream().anyMatch(r -> Integer.valueOf(410).equals(r.get("last_status_code")))).isTrue();
	}

	@Test
	void notFoundAlsoRemovesSubscription() throws Exception {
		respond(404);
		enqueueInTransaction();
		worker.processBatch();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM push_subscription WHERE id = ?", Long.class, subscriptionId)).isZero();
		assertThat(row().get("status")).isEqualTo("FAILED");
	}

	@Test
	void permanentRejectionIsNotRetried() throws Exception {
		respond(400);
		enqueueInTransaction();
		worker.processBatch();
		assertThat(row().get("status")).isEqualTo("FAILED");
		assertThat(row().get("attempts")).isEqualTo(1);
		makeDue();
		assertThat(worker.processBatch()).isZero();
	}

	@Test
	void outboxSurvivesRestart() throws Exception {
		respond(201);
		enqueueInTransaction();
		// "Restart" 1: belum sempat diproses -> masih PENDING di DB, diproses oleh worker baru
		// "Restart" 2: instance mati di tengah kirim (SENDING, lease habis) -> diklaim ulang
		jdbc.update("UPDATE push_outbox SET status = 'SENDING', attempts = 1, locked_until = now() - interval '1 second' WHERE member_id = ?",
				memberId);

		PushOutboxWorker afterRestart = new PushOutboxWorker(outbox, pushService, meters, true, 100, 2, 3, Duration.ofSeconds(30),
				Duration.ofHours(1), Duration.ofMinutes(3), Duration.ofSeconds(5), Duration.ofDays(30));
		try {
			assertThat(afterRestart.processBatch()).isEqualTo(1);
		} finally {
			afterRestart.shutdown();
		}
		assertThat(row().get("status")).isEqualTo("SENT");
		assertThat(row().get("attempts")).isEqualTo(2);
	}

	@Test
	void leasedRowIsNotClaimedTwice() throws Exception {
		enqueueInTransaction();
		assertThat(outbox.claim(10, Duration.ofMinutes(3))).hasSize(1);
		// Instance lain: baris masih dipegang lease -> tidak diambil
		assertThat(outbox.claim(10, Duration.ofMinutes(3))).isEmpty();
	}

	@Test
	void oldFinishedRowsAreCleanedUp() {
		enqueueInTransaction();
		jdbc.update("UPDATE push_outbox SET status = 'SENT', updated_at = now() - interval '31 days' WHERE member_id = ?", memberId);
		enqueueInTransaction(); // baru, tetap disimpan
		assertThat(outbox.deleteFinishedOlderThan(Duration.ofDays(30), 1000)).isGreaterThanOrEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM push_outbox WHERE member_id = ?", Long.class, memberId)).isEqualTo(1);
		assertThat(row().get("status")).isEqualTo("PENDING");
	}
}
