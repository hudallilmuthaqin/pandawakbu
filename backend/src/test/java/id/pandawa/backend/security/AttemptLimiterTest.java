package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import id.pandawa.backend.exception.TooManyRequestsException;
import id.pandawa.backend.security.AttemptLimiter.Rule;

/**
 * PP-06: pembatas percobaan tersimpan di database (bertahan saat restart / berlaku lintas instance), penundaan
 * progresif menggantikan penguncian keras, dan tetap tercatat walau transaksi pemanggil di-rollback.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" })
@ActiveProfiles("dev")
class AttemptLimiterTest {

	private static final Rule PROGRESSIVE = Rule.progressive("TEST_PROGRESSIVE", 3, Duration.ofHours(1), Duration.ofSeconds(30), Duration.ofMinutes(2));
	private static final Rule WINDOW = Rule.window("TEST_WINDOW", 2, Duration.ofMinutes(15));

	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private PlatformTransactionManager txManager;

	/** Jam yang bisa dimajukan manual. */
	static final class MutableClock extends Clock {
		Instant now = Instant.parse("2026-12-31T03:00:00Z");

		void advance(Duration d) {
			now = now.plus(d);
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return now;
		}
	}

	private final MutableClock clock = new MutableClock();

	private AttemptLimiter limiter() {
		return new AttemptLimiter(jdbc, txManager, clock);
	}

	private static String key() {
		return "uji-" + UUID.randomUUID();
	}

	@Test
	void progressiveDelayDoublesUpToTheMaximumAndExpires() {
		AttemptLimiter limiter = limiter();
		String key = key();
		for (int i = 0; i < 2; i++) limiter.record(PROGRESSIVE, key);
		assertThatCode(() -> limiter.check(PROGRESSIVE, key, "x")).doesNotThrowAnyException();

		limiter.record(PROGRESSIVE, key); // gagal ke-3 = batas -> tunda 30 detik
		assertThatThrownBy(() -> limiter.check(PROGRESSIVE, key, "Terlalu banyak."))
				.isInstanceOf(TooManyRequestsException.class).hasMessage("Terlalu banyak. Coba lagi dalam 30 detik.")
				.satisfies(e -> assertThat(((TooManyRequestsException) e).getRetryAfterSeconds()).isEqualTo(30));
		clock.advance(Duration.ofSeconds(31));
		assertThatCode(() -> limiter.check(PROGRESSIVE, key, "x")).doesNotThrowAnyException();

		limiter.record(PROGRESSIVE, key); // ke-4 -> 60 detik
		assertThatThrownBy(() -> limiter.check(PROGRESSIVE, key, "x")).hasMessageContaining("1 menit")
				.satisfies(e -> assertThat(((TooManyRequestsException) e).getRetryAfterSeconds()).isEqualTo(60));
		clock.advance(Duration.ofSeconds(61));
		limiter.record(PROGRESSIVE, key); // ke-5 -> 120 detik (= maks)
		limiter.record(PROGRESSIVE, key); // ke-6 -> tetap maks 2 menit, bukan 4
		assertThatThrownBy(() -> limiter.check(PROGRESSIVE, key, "x"))
				.satisfies(e -> assertThat(((TooManyRequestsException) e).getRetryAfterSeconds()).isEqualTo(120))
				.hasMessageContaining("2 menit");
	}

	@Test
	void counterStartsOverAfterTheWindow() {
		AttemptLimiter limiter = limiter();
		String key = key();
		for (int i = 0; i < 3; i++) limiter.record(PROGRESSIVE, key);
		clock.advance(Duration.ofHours(1).plusSeconds(1));
		assertThatCode(() -> limiter.check(PROGRESSIVE, key, "x")).doesNotThrowAnyException();
		limiter.record(PROGRESSIVE, key); // hitungan mulai dari 1 lagi -> belum ditunda
		assertThatCode(() -> limiter.check(PROGRESSIVE, key, "x")).doesNotThrowAnyException();
	}

	@Test
	void windowRuleBlocksUntilTheWindowEnds() {
		AttemptLimiter limiter = limiter();
		String key = key();
		limiter.record(WINDOW, key);
		assertThatCode(() -> limiter.check(WINDOW, key, "x")).doesNotThrowAnyException();
		limiter.record(WINDOW, key);
		assertThatThrownBy(() -> limiter.check(WINDOW, key, "x")).hasMessageContaining("15 menit");
		clock.advance(Duration.ofMinutes(10));
		assertThatThrownBy(() -> limiter.check(WINDOW, key, "x")).hasMessageContaining("5 menit");
		clock.advance(Duration.ofMinutes(5));
		assertThatCode(() -> limiter.check(WINDOW, key, "x")).doesNotThrowAnyException();
	}

	@Test
	void stateSurvivesRestartAndIsSharedBetweenInstances() {
		String key = key();
		AttemptLimiter instanceA = limiter();
		for (int i = 0; i < 3; i++) instanceA.record(PROGRESSIVE, key);
		// Instance baru (= backend di-restart, atau instance kedua) melihat hitungan yang sama
		AttemptLimiter instanceB = limiter();
		assertThatThrownBy(() -> instanceB.check(PROGRESSIVE, key, "x")).isInstanceOf(TooManyRequestsException.class);
		instanceB.reset(PROGRESSIVE, key);
		assertThatCode(() -> instanceA.check(PROGRESSIVE, key, "x")).doesNotThrowAnyException();
	}

	@Test
	void failuresAreKeptWhenTheCallersTransactionRollsBackOrIsReadOnly() {
		AttemptLimiter limiter = limiter();
		String key = key();
		TransactionTemplate readOnly = new TransactionTemplate(txManager);
		readOnly.setReadOnly(true);
		for (int i = 0; i < 3; i++) {
			try {
				readOnly.executeWithoutResult(tx -> {
					limiter.record(PROGRESSIVE, key);
					throw new IllegalStateException("password salah -> transaksi login di-rollback");
				});
			} catch (IllegalStateException expected) {
				// seperti BadCredentialsException di AuthService
			}
		}
		assertThatThrownBy(() -> limiter.check(PROGRESSIVE, key, "x")).isInstanceOf(TooManyRequestsException.class);
	}

	@Test
	void keysAreStoredHashedNotInPlainText() {
		AttemptLimiter limiter = limiter();
		String key = "korban@uji.local|203.0.113.50|" + UUID.randomUUID();
		limiter.record(PROGRESSIVE, key);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM auth_attempt WHERE key_hash = ?", Long.class,
				AttemptLimiter.keyHash(PROGRESSIVE, key))).isEqualTo(1);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM auth_attempt WHERE key_hash LIKE '%korban%'", Long.class)).isZero();
	}

	@Test
	void purgeRemovesOnlyOldRowsThatAreNoLongerBlocking() {
		AttemptLimiter limiter = limiter();
		String old = key();
		String recent = key();
		limiter.record(WINDOW, old);
		clock.advance(AttemptLimiter.RETENTION.plusMinutes(1));
		limiter.record(WINDOW, recent);
		limiter.purgeExpired();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM auth_attempt WHERE key_hash = ?", Long.class, AttemptLimiter.keyHash(WINDOW, old)))
				.isZero();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM auth_attempt WHERE key_hash = ?", Long.class, AttemptLimiter.keyHash(WINDOW, recent)))
				.isEqualTo(1);
	}

	@Test
	void delayFormula() {
		Rule r = Rule.progressive("X", 5, Duration.ofHours(1), Duration.ofSeconds(30), Duration.ofMinutes(15));
		assertThat(r.delayAfter(4)).isZero();
		assertThat(r.delayAfter(5)).isEqualTo(Duration.ofSeconds(30));
		assertThat(r.delayAfter(6)).isEqualTo(Duration.ofMinutes(1));
		assertThat(r.delayAfter(9)).isEqualTo(Duration.ofMinutes(8));
		assertThat(r.delayAfter(10)).isEqualTo(Duration.ofMinutes(15));
		assertThat(r.delayAfter(1000)).isEqualTo(Duration.ofMinutes(15));
		assertThat(AttemptLimiter.describe(59)).isEqualTo("59 detik");
		assertThat(AttemptLimiter.describe(61)).isEqualTo("2 menit");
	}
}
