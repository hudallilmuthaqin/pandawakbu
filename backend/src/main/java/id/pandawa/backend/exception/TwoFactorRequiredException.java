package id.pandawa.backend.exception;

/** Username & password admin benar, tapi kode verifikasi 2 langkah belum diisi -> 401 + twoFactorRequired. */
public class TwoFactorRequiredException extends RuntimeException {

	public TwoFactorRequiredException() {
		super("Masukkan kode 6 digit dari aplikasi authenticator Anda");
	}
}
