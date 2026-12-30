package id.pandawa.backend.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.stereotype.Component;

import id.pandawa.backend.exception.TooManyRequestsException;

/**
 * Pembatas percobaan sederhana di memori (cukup untuk satu instance backend).
 * Dipakai untuk login gagal (per akun & per IP) dan registrasi (per IP).
 */
@Component
public class AttemptLimiter {

	private static final int MAX_TRACKED_KEYS = 10_000;

	private record Window(Instant start, int count) {
	}

	private final Map<String, Window> windows = new ConcurrentHashMap<>();

	/** Tolak (429) kalau kunci ini sudah mencapai batas dalam jendela waktunya. */
	public void check(String key, int max, Duration window, String message) {
		Window w = current(key, window);
		if (w != null && w.count() >= max) {
			long minutes = Math.max(1, Duration.between(Instant.now(), w.start().plus(window)).toMinutes() + 1);
			throw new TooManyRequestsException(message + " Coba lagi dalam " + minutes + " menit.");
		}
	}

	/** Catat satu percobaan untuk kunci ini. */
	public void record(String key, Duration window) {
		if (windows.size() > MAX_TRACKED_KEYS) {
			Instant cutoff = Instant.now().minus(Duration.ofDays(1));
			windows.values().removeIf(w -> w.start().isBefore(cutoff));
		}
		Instant now = Instant.now();
		windows.compute(key, (k, w) -> w == null || w.start().plus(window).isBefore(now)
				? new Window(now, 1)
				: new Window(w.start(), w.count() + 1));
	}

	/** Hapus catatan, mis. setelah login berhasil. */
	public void reset(String key) {
		windows.remove(key);
	}

	private Window current(String key, Duration window) {
		Window w = windows.get(key);
		if (w != null && w.start().plus(window).isBefore(Instant.now())) {
			windows.remove(key, w);
			return null;
		}
		return w;
	}
}
