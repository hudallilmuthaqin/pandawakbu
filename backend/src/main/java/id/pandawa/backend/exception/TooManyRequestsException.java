package id.pandawa.backend.exception;

/** Terlalu banyak percobaan (login gagal / registrasi) dalam waktu singkat -> 429 (+ header Retry-After). */
public class TooManyRequestsException extends RuntimeException {

	private final long retryAfterSeconds;

	public TooManyRequestsException(String message) {
		this(message, 0);
	}

	public TooManyRequestsException(String message, long retryAfterSeconds) {
		super(message);
		this.retryAfterSeconds = retryAfterSeconds;
	}

	/** Detik sampai boleh mencoba lagi; 0 = tidak diketahui. */
	public long getRetryAfterSeconds() {
		return retryAfterSeconds;
	}
}
