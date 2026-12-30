package id.pandawa.backend.exception;

/** Akun sah tetapi tidak berhak atas aksi ini (mis. member bukan pengurus, atau sesi bukan hari ini). */
public class ForbiddenException extends RuntimeException {

	public ForbiddenException(String message) {
		super(message);
	}
}
