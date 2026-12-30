package id.pandawa.backend.security;

import java.time.Instant;

/** Kode TOTP untuk test, dihitung dengan algoritma yang sama seperti aplikasi authenticator. */
public final class TotpTestCodes {

	private TotpTestCodes() {
	}

	/** offsetSteps 0 = kode saat ini, +1 = 30 detik berikutnya (masih diterima sebagai toleransi jam). */
	public static String code(String base32Secret, int offsetSteps) {
		long step = Instant.now().getEpochSecond() / 30 + offsetSteps;
		return Totp.codeAt(Totp.unbase32(base32Secret), step);
	}
}
