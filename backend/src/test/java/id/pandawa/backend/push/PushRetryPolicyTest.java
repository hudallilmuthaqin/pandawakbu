package id.pandawa.backend.push;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;

import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

/** PP-17: jeda retry (backoff eksponensial + Retry-After) tanpa database. */
class PushRetryPolicyTest {

	private final PushOutboxWorker worker = new PushOutboxWorker(Mockito.mock(PushOutbox.class), Mockito.mock(PushService.class),
			new SimpleMeterRegistry(), false, 100, 1, 5, Duration.ofSeconds(30), Duration.ofHours(1), Duration.ofMinutes(3),
			Duration.ofSeconds(20), Duration.ofDays(30));

	@Test
	void exponentialBackoffIsCapped() {
		assertThat(worker.backoff(1, null)).isEqualTo(Duration.ofSeconds(30));
		assertThat(worker.backoff(2, null)).isEqualTo(Duration.ofMinutes(2));
		assertThat(worker.backoff(3, null)).isEqualTo(Duration.ofMinutes(8));
		assertThat(worker.backoff(4, null)).isEqualTo(Duration.ofMinutes(32));
		assertThat(worker.backoff(5, null)).isEqualTo(Duration.ofHours(1));
		assertThat(worker.backoff(50, null)).isEqualTo(Duration.ofHours(1));
	}

	@Test
	void retryAfterIsHonouredButCapped() {
		assertThat(worker.backoff(1, Duration.ofMinutes(5))).isEqualTo(Duration.ofMinutes(5));
		assertThat(worker.backoff(1, Duration.ofSeconds(5))).isEqualTo(Duration.ofSeconds(30));
		assertThat(worker.backoff(1, Duration.ofDays(1))).isEqualTo(Duration.ofHours(1));
	}

	@Test
	void parsesRetryAfterHeader() {
		assertThat(PushService.parseRetryAfter("120")).isEqualTo(Duration.ofSeconds(120));
		assertThat(PushService.parseRetryAfter(null)).isNull();
		assertThat(PushService.parseRetryAfter("bukan-angka")).isNull();
		String date = DateTimeFormatter.RFC_1123_DATE_TIME.format(ZonedDateTime.now(ZoneOffset.UTC).plusMinutes(10));
		assertThat(PushService.parseRetryAfter(date)).isBetween(Duration.ofMinutes(9), Duration.ofMinutes(10));
		worker.shutdown();
	}
}
