package id.pandawa.backend.controller.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.jayway.jsonpath.JsonPath;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.security.AuthCookies;
import id.pandawa.backend.security.SecretCipher;
import id.pandawa.backend.security.TokenService;
import id.pandawa.backend.security.TotpTestCodes;
import jakarta.servlet.http.Cookie;

/**
 * DIG-3: verifikasi 2 langkah wajib untuk admin, kunci TOTP terenkripsi, login member tidak berubah.
 * Memakai database PostgreSQL yang sama dengan PandawaBackendApplicationTests (profil dev).
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.auth.cookie-secure=false" })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class AdminTwoFactorEnforcementTest {

	private static final String PASSWORD = "PasswordAdmin123";
	/** Origin bawaan development (diizinkan untuk area member & admin), wajib untuk request pengubah data (DIG-4). */
	private static final String ORIGIN = "http://localhost:5173";

	@Autowired
	private MockMvc mvc;
	@Autowired
	private AdminUserRepository adminUserRepository;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;
	@Autowired
	private SecretCipher secretCipher;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private JwtEncoder jwtEncoder;

	@Test
	void adminWithoutTwoFactorCanOnlySetUpTwoFactor() throws Exception {
		AdminUser admin = newAdmin();

		MvcResult login = loginAdmin(admin.getUsername(), null)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.twoFactorEnabled").value(false))
				.andExpect(jsonPath("$.twoFactorSetupRequired").value(true))
				.andReturn();
		Cookie setupSession = adminCookie(login);

		// Fitur admin ditolak, termasuk ganti password
		mvc.perform(get("/api/admin/dashboard").cookie(setupSession)).andExpect(status().isForbidden());
		mvc.perform(get("/api/admin/members").cookie(setupSession)).andExpect(status().isForbidden());
		mvc.perform(put("/api/admin/auth/password").header("Origin", ORIGIN).cookie(setupSession).contentType(MediaType.APPLICATION_JSON)
				.content("{\"currentPassword\":\"" + PASSWORD + "\",\"newPassword\":\"PasswordBaru123\"}"))
				.andExpect(status().isForbidden());
		// Halaman penyiapan 2FA tetap bisa dibuka
		mvc.perform(get("/api/admin/auth/me").cookie(setupSession))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.twoFactorSetupRequired").value(true));
		// 2FA tidak bisa dinonaktifkan (endpoint dihapus)
		mvc.perform(post("/api/admin/auth/2fa/disable").header("Origin", ORIGIN).cookie(setupSession).contentType(MediaType.APPLICATION_JSON)
				.content("{\"password\":\"" + PASSWORD + "\",\"code\":\"123456\"}"))
				.andExpect(result -> assertThat(result.getResponse().getStatus()).isIn(403, 404, 405));
	}

	@Test
	void settingUpTwoFactorGrantsFullAccessAndStoresSecretEncrypted() throws Exception {
		AdminUser admin = newAdmin();
		Cookie setupSession = adminCookie(loginAdmin(admin.getUsername(), null).andExpect(status().isOk()).andReturn());

		MvcResult setup = mvc.perform(post("/api/admin/auth/2fa/setup").header("Origin", ORIGIN).cookie(setupSession))
				.andExpect(status().isOk()).andReturn();
		String secret = JsonPath.read(setup.getResponse().getContentAsString(), "$.secret");

		String pending = jdbc.queryForObject("SELECT totp_pending_secret FROM admin_user WHERE id = ?", String.class, admin.getId());
		assertThat(pending).startsWith(SecretCipher.PREFIX).doesNotContain(secret);

		// Kode salah ditolak
		mvc.perform(post("/api/admin/auth/2fa/enable").header("Origin", ORIGIN).cookie(setupSession).contentType(MediaType.APPLICATION_JSON)
				.content("{\"code\":\"000000\"}".replace("000000", wrongCode(secret))))
				.andExpect(status().isBadRequest());

		MvcResult enabled = mvc.perform(post("/api/admin/auth/2fa/enable").header("Origin", ORIGIN).cookie(setupSession).contentType(MediaType.APPLICATION_JSON)
				.content("{\"code\":\"" + TotpTestCodes.code(secret, 0) + "\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.twoFactorEnabled").value(true))
				.andExpect(jsonPath("$.twoFactorSetupRequired").value(false))
				.andReturn();
		Cookie fullSession = adminCookie(enabled);

		// Kunci TOTP tersimpan terenkripsi dan bisa didekripsi kembali ke kunci yang sama
		String stored = jdbc.queryForObject("SELECT totp_secret FROM admin_user WHERE id = ?", String.class, admin.getId());
		assertThat(stored).startsWith(SecretCipher.PREFIX).doesNotContain(secret);
		assertThat(secretCipher.decrypt(stored, SecretCipher.CTX_TOTP_SECRET)).isEqualTo(secret);
		assertThat(jdbc.queryForObject("SELECT totp_pending_secret FROM admin_user WHERE id = ?", String.class, admin.getId())).isNull();

		mvc.perform(get("/api/admin/dashboard").cookie(fullSession)).andExpect(status().isOk());
		// Sesi lama (hanya password) berakhir
		mvc.perform(get("/api/admin/dashboard").cookie(setupSession)).andExpect(status().isUnauthorized());

		// Login berikutnya: tanpa kode -> diminta kode; kode salah -> ditolak; kode benar -> akses penuh
		loginAdmin(admin.getUsername(), null)
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.twoFactorRequired").value(true));
		loginAdmin(admin.getUsername(), wrongCode(secret)).andExpect(status().isUnauthorized());
		MvcResult login = loginAdmin(admin.getUsername(), TotpTestCodes.code(secret, 1))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.twoFactorSetupRequired").value(false))
				.andReturn();
		mvc.perform(get("/api/admin/dashboard").cookie(adminCookie(login))).andExpect(status().isOk());
	}

	@Test
	void adminTokenWithoutVerifiedTwoFactorIsRejected() throws Exception {
		AdminUser admin = newAdmin();
		admin.setTotpSecret(secretCipher.encrypt("JBSWY3DPEHPK3PXP", SecretCipher.CTX_TOTP_SECRET));
		admin = adminUserRepository.save(admin);

		// Token admin tanpa claim mfa (mis. token lama sebelum aturan ini) untuk admin yang 2FA-nya aktif
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer("pandawa-backend").issuedAt(now).expiresAt(now.plus(Duration.ofHours(1)))
				.subject(admin.getId().toString())
				.claim(TokenService.ROLE_CLAIM, TokenService.ROLE_ADMIN)
				.claim(TokenService.VERSION_CLAIM, admin.getTokenVersion())
				.build();
		String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

		mvc.perform(get("/api/admin/dashboard").cookie(new Cookie(AuthCookies.ADMIN_NAME, token)))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void memberLoginIsUnaffected() throws Exception {
		Member member = new Member();
		member.setFullName("Member Uji 2FA");
		member.setEmail("member-" + UUID.randomUUID() + "@contoh.id");
		member.setPasswordHash(passwordEncoder.encode("PasswordMember123"));
		member.setStatus(MemberStatus.ACTIVE);
		member = memberRepository.save(member);

		MvcResult login = mvc.perform(post("/api/auth/login").header("Origin", ORIGIN).contentType(MediaType.APPLICATION_JSON)
				.content("{\"identifier\":\"" + member.getEmail() + "\",\"password\":\"PasswordMember123\"}"))
				.andExpect(status().isOk())
				.andReturn();
		Cookie memberCookie = login.getResponse().getCookie(AuthCookies.NAME);
		assertThat(memberCookie).isNotNull();

		mvc.perform(get("/api/auth/me").cookie(memberCookie)).andExpect(status().isOk());
		// Cookie member tetap tidak berlaku di panel admin
		mvc.perform(get("/api/admin/dashboard").cookie(new Cookie(AuthCookies.ADMIN_NAME, memberCookie.getValue())))
				.andExpect(result -> assertThat(result.getResponse().getStatus()).isIn(401, 403));
	}

	private AdminUser newAdmin() {
		AdminUser admin = new AdminUser();
		admin.setUsername("uji2fa-" + UUID.randomUUID().toString().substring(0, 8));
		admin.setFullName("Admin Uji 2FA");
		admin.setPasswordHash(passwordEncoder.encode(PASSWORD));
		return adminUserRepository.save(admin);
	}

	private org.springframework.test.web.servlet.ResultActions loginAdmin(String username, String code) throws Exception {
		String body = "{\"username\":\"" + username + "\",\"password\":\"" + PASSWORD + "\""
				+ (code == null ? "" : ",\"code\":\"" + code + "\"") + "}";
		return mvc.perform(post("/api/admin/auth/login").header("Origin", ORIGIN).contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private static Cookie adminCookie(MvcResult result) {
		Cookie cookie = result.getResponse().getCookie(AuthCookies.ADMIN_NAME);
		assertThat(cookie).as("cookie sesi admin").isNotNull();
		return cookie;
	}

	/** Kode 6 digit yang pasti tidak cocok dengan kode di sekitar waktu sekarang. */
	private static String wrongCode(String secret) {
		for (int i = 0; i < 1000; i++) {
			String candidate = String.format("%06d", (int) (Math.random() * 1_000_000));
			boolean matches = false;
			for (int d = -2; d <= 2; d++) {
				if (candidate.equals(TotpTestCodes.code(secret, d))) matches = true;
			}
			if (!matches) return candidate;
		}
		throw new IllegalStateException();
	}
}
