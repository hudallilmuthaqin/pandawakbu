package id.pandawa.backend.security;

import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * Token disimpan di cookie HttpOnly agar tidak bisa dibaca JavaScript (aman dari XSS).
 * Member dan admin memakai cookie berbeda, sehingga login di panel user tidak memberi akses ke panel admin.
 * Member tetap masuk sampai logout sendiri: cookie berlaku setahun dan diperpanjang setiap kali aplikasi dipakai
 * (lihat TokenService.renew), karena banyak member yang kesulitan mengingat password.
 */
@Component
public class AuthCookies {

	public static final String NAME = "PANDAWA_TOKEN";
	public static final String ADMIN_NAME = "PANDAWA_ADMIN_TOKEN";
	public static final Duration MEMBER_VALIDITY = Duration.ofDays(365);
	public static final Duration ADMIN_VALIDITY = Duration.ofHours(12);

	@Value("${app.auth.cookie-secure}")
	private boolean secure;

	public ResponseCookie create(String token) {
		return base(NAME, token).maxAge(MEMBER_VALIDITY).build();
	}

	public ResponseCookie clear() {
		return base(NAME, "").maxAge(0).build();
	}

	/** Cookie admin selalu cookie sesi (hilang saat browser ditutup). */
	public ResponseCookie createAdmin(String token) {
		return base(ADMIN_NAME, token).build();
	}

	public ResponseCookie clearAdmin() {
		return base(ADMIN_NAME, "").maxAge(0).build();
	}

	private ResponseCookie.ResponseCookieBuilder base(String name, String value) {
		return ResponseCookie.from(name, value)
				.httpOnly(true)
				.secure(secure)
				.sameSite("Lax")
				.path("/api");
	}
}
