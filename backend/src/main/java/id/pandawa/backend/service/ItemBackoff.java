package id.pandawa.backend.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import lombok.extern.slf4j.Slf4j;

/**
 * Jejak kegagalan per item untuk job terjadwal (PP-18). Item yang gagal tidak dicoba ulang setiap putaran tanpa
 * batas: percobaan berikutnya ditunda bertahap (base, 2x, 4x, ... maks. {@code max}) dan setiap kegagalan tercatat
 * di log beserta jumlahnya. Kegagalan pertama dan setiap kelipatan {@link #ALERT_EVERY} dicatat sebagai ERROR
 * (dengan stack trace pada yang pertama) agar terlihat di log; sisanya WARN.
 * <p>
 * Disimpan di memori: setelah restart item dicoba lagi sekali, lalu kembali mengikuti penundaan.
 */
@Slf4j
final class ItemBackoff {

	static final int ALERT_EVERY = 10;

	record Failure(int count, Instant nextAttemptAt, String lastError) {
	}

	private final String job;
	private final Duration base;
	private final Duration max;
	private final Clock clock;
	private final Map<String, Failure> failures = new ConcurrentHashMap<>();

	ItemBackoff(String job, Duration base, Duration max) {
		this(job, base, max, Clock.systemUTC());
	}

	ItemBackoff(String job, Duration base, Duration max, Clock clock) {
		this.job = job;
		this.base = base;
		this.max = max;
		this.clock = clock;
	}

	/** true = item ini masih dalam masa tunda setelah gagal; lewati pada putaran ini. */
	boolean shouldSkip(String item) {
		Failure f = failures.get(item);
		return f != null && f.nextAttemptAt().isAfter(clock.instant());
	}

	void succeeded(String item) {
		Failure f = failures.remove(item);
		if (f != null) {
			log.info("{}: {} berhasil setelah {} kali gagal", job, item, f.count());
		}
	}

	void failed(String item, Exception e) {
		Failure f = failures.compute(item, (k, old) -> {
			int count = old == null ? 1 : old.count() + 1;
			return new Failure(count, clock.instant().plus(delayAfter(count)), e.toString());
		});
		String retry = "dicoba lagi setelah " + delayAfter(f.count()).toSeconds() + " detik";
		if (f.count() == 1) {
			log.error("{}: {} gagal ({}); item lain tetap diproses, {}", job, item, e.getMessage(), retry, e);
		} else if (f.count() % ALERT_EVERY == 0) {
			log.error("{}: {} sudah gagal {} kali berturut-turut, perlu dicek manual. Error terakhir: {}; {}", job, item,
					f.count(), e, retry);
		} else {
			log.warn("{}: {} gagal lagi (ke-{}): {}; {}", job, item, f.count(), e.getMessage(), retry);
		}
	}

	Duration delayAfter(int count) {
		Duration d = base.multipliedBy(1L << Math.min(count - 1, 20));
		return d.compareTo(max) > 0 ? max : d;
	}

	Map<String, Failure> snapshot() {
		return Map.copyOf(failures);
	}

	void clear() {
		failures.clear();
	}
}
