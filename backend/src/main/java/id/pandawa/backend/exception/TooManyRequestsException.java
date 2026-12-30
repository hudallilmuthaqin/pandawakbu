package id.pandawa.backend.exception;

/** Terlalu banyak percobaan (login gagal / registrasi) dalam waktu singkat -> 429. */
public class TooManyRequestsException extends RuntimeException {

	public TooManyRequestsException(String message) {
		super(message);
	}
}
