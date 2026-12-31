package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.MemberRepository;
import jakarta.servlet.http.Cookie;

/**
 * DIG-4 (PP-09): perlindungan CSRF berbasis Origin & CORS terpisah untuk area admin dan member,
 * dengan konfigurasi origin seperti produksi.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.auth.cookie-secure=false",
		"app.origins.member=https://pbpandawakbu.com,https://www.pbpandawakbu.com",
		"app.origins.admin=https://admin.pbpandawakbu.com",
		// Origin production di atas database test (profil dev): izinkan secara eksplisit (lihat DevProfileGuard, PP-11)
		"app.test.allow-dev-profile-with-https-origins=true" })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class OriginCsrfProtectionTest {

	private static final String MEMBER_ORIGIN = "https://pbpandawakbu.com";
	private static final String ADMIN_ORIGIN = "https://admin.pbpandawakbu.com";
	private static final String FOREIGN_ORIGIN = "https://situs-jahat.example";
	private static final String ADMIN_PASSWORD = "PasswordAdmin123";
	private static final String MEMBER_PASSWORD = "PasswordMember123";

	@Autowired
	private MockMvc mvc;
	@Autowired
	private AdminUserRepository adminUserRepository;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;

	// ===== Area admin =====

	@Test
	void adminLoginFromAdminOriginIsAccepted() throws Exception {
		AdminUser admin = newAdmin();
		mvc.perform(adminLogin(admin).header(HttpHeaders.ORIGIN, ADMIN_ORIGIN))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ADMIN_ORIGIN));
	}

	@Test
	void adminLoginFromMemberOrForeignOriginIsRejected() throws Exception {
		AdminUser admin = newAdmin();
		for (String origin : new String[] { MEMBER_ORIGIN, "https://www.pbpandawakbu.com", FOREIGN_ORIGIN, "null" }) {
			mvc.perform(adminLogin(admin).header(HttpHeaders.ORIGIN, origin))
					.andExpect(status().isForbidden())
					.andExpect(result -> assertThat(result.getResponse().getCookie(AuthCookies.ADMIN_NAME)).isNull());
		}
	}

	@Test
	void mutatingAdminRequestWithAdminCookieRequiresAdminOrigin() throws Exception {
		Cookie adminCookie = loggedInAdmin();

		// Skrip di aplikasi member (mis. XSS) yang memanggil API admin dengan cookie admin
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.ORIGIN, MEMBER_ORIGIN))
				.andExpect(status().isForbidden());
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.ORIGIN, FOREIGN_ORIGIN))
				.andExpect(status().isForbidden());
		// Mirip origin admin tapi beda scheme / port / host
		for (String lookalike : new String[] { "http://admin.pbpandawakbu.com", "https://admin.pbpandawakbu.com:8443",
				"https://admin.pbpandawakbu.com.situs-jahat.example" }) {
			mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.ORIGIN, lookalike))
					.andExpect(status().isForbidden());
		}
		// Request berkredensial tanpa Origin & Referer
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie))
				.andExpect(status().isForbidden())
				.andExpect(jsonPath("$.status").value(403));
		// Referer dari aplikasi member juga ditolak
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.REFERER, MEMBER_ORIGIN + "/profil"))
				.andExpect(status().isForbidden());

		// Dari panel admin: diterima (Origin, atau Referer bila browser tidak mengirim Origin)
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.ORIGIN, ADMIN_ORIGIN))
				.andExpect(status().isOk());
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.REFERER, ADMIN_ORIGIN + "/admin/keamanan"))
				.andExpect(status().isOk());
		// Penulisan host di Origin tidak peka huruf besar
		mvc.perform(post("/api/admin/auth/2fa/setup").cookie(adminCookie).header(HttpHeaders.ORIGIN, "https://ADMIN.pbpandawakbu.com"))
				.andExpect(status().isOk());
	}

	@Test
	void adminGetFromAdminOriginWorksButMemberOriginCannotReadAdminApi() throws Exception {
		Cookie adminCookie = loggedInAdmin();

		mvc.perform(get("/api/admin/auth/me").cookie(adminCookie).header(HttpHeaders.ORIGIN, ADMIN_ORIGIN))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ADMIN_ORIGIN))
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
		// CORS area admin tidak mengizinkan origin member: respons tidak boleh terbaca oleh skrip di aplikasi member
		mvc.perform(get("/api/admin/auth/me").cookie(adminCookie).header(HttpHeaders.ORIGIN, MEMBER_ORIGIN))
				.andExpect(status().isForbidden())
				.andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
		// Navigasi / request GET tanpa Origin tetap jalan
		mvc.perform(get("/api/admin/auth/me").cookie(adminCookie)).andExpect(status().isOk());
	}

	@Test
	void corsPreflightIsSeparatedPerArea() throws Exception {
		mvc.perform(preflight("/api/admin/members/1/approve", ADMIN_ORIGIN))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ADMIN_ORIGIN));
		mvc.perform(preflight("/api/admin/members/1/approve", MEMBER_ORIGIN))
				.andExpect(status().isForbidden())
				.andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));

		mvc.perform(preflight("/api/profile", MEMBER_ORIGIN))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, MEMBER_ORIGIN));
		mvc.perform(preflight("/api/profile", ADMIN_ORIGIN))
				.andExpect(status().isForbidden());
		mvc.perform(preflight("/api/profile", FOREIGN_ORIGIN))
				.andExpect(status().isForbidden());
	}

	// ===== Area member =====

	@Test
	void memberApiAcceptsMemberOriginsOnly() throws Exception {
		Member member = newMember();

		// Login dari domain utama & www diterima, GET dengan cookie dari origin member tetap berfungsi
		Cookie memberCookie = mvc.perform(memberLogin(member).header(HttpHeaders.ORIGIN, MEMBER_ORIGIN))
				.andExpect(status().isOk())
				.andReturn().getResponse().getCookie(AuthCookies.NAME);
		assertThat(memberCookie).isNotNull();
		mvc.perform(memberLogin(member).header(HttpHeaders.ORIGIN, "https://www.pbpandawakbu.com")).andExpect(status().isOk());
		mvc.perform(get("/api/auth/me").cookie(memberCookie).header(HttpHeaders.ORIGIN, MEMBER_ORIGIN))
				.andExpect(status().isOk())
				.andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, MEMBER_ORIGIN));

		// Login CSRF dari situs asing / dari subdomain admin ditolak
		mvc.perform(memberLogin(member).header(HttpHeaders.ORIGIN, FOREIGN_ORIGIN)).andExpect(status().isForbidden());
		mvc.perform(memberLogin(member).header(HttpHeaders.ORIGIN, ADMIN_ORIGIN)).andExpect(status().isForbidden());

		// Mengubah data dengan cookie member dari origin asing / tanpa Origin ditolak
		String body = "{\"currentPassword\":\"" + MEMBER_PASSWORD + "\",\"newPassword\":\"PasswordBaru12345\"}";
		mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/profile/password")
				.cookie(memberCookie).header(HttpHeaders.ORIGIN, FOREIGN_ORIGIN)
				.contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isForbidden());
		mvc.perform(post("/api/auth/logout").cookie(memberCookie)).andExpect(status().isForbidden());

		// Logout dari aplikasi member diterima
		mvc.perform(post("/api/auth/logout").cookie(memberCookie).header(HttpHeaders.ORIGIN, MEMBER_ORIGIN))
				.andExpect(result -> assertThat(result.getResponse().getStatus()).isLessThan(300));
	}

	@Test
	void requestWithoutCookieAndWithoutOriginIsNotCsrfAndPassesTheOriginCheck() throws Exception {
		// Klien non-browser (curl, integrasi) tanpa cookie tidak bisa dipakai untuk CSRF: tidak ditolak oleh filter Origin
		Member member = newMember();
		mvc.perform(memberLogin(member)).andExpect(status().isOk());
	}

	// ===== Helper =====

	private Cookie loggedInAdmin() throws Exception {
		Cookie cookie = mvc.perform(adminLogin(newAdmin()).header(HttpHeaders.ORIGIN, ADMIN_ORIGIN))
				.andExpect(status().isOk())
				.andReturn().getResponse().getCookie(AuthCookies.ADMIN_NAME);
		assertThat(cookie).as("cookie sesi admin").isNotNull();
		return cookie;
	}

	private AdminUser newAdmin() {
		AdminUser admin = new AdminUser();
		admin.setUsername("ujiorigin-" + UUID.randomUUID().toString().substring(0, 8));
		admin.setFullName("Admin Uji Origin");
		admin.setPasswordHash(passwordEncoder.encode(ADMIN_PASSWORD));
		return adminUserRepository.save(admin);
	}

	private Member newMember() {
		Member member = new Member();
		member.setFullName("Member Uji Origin");
		member.setEmail("origin-" + UUID.randomUUID() + "@contoh.id");
		member.setPasswordHash(passwordEncoder.encode(MEMBER_PASSWORD));
		member.setStatus(MemberStatus.ACTIVE);
		return memberRepository.save(member);
	}

	private static MockHttpServletRequestBuilder adminLogin(AdminUser admin) {
		return post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + admin.getUsername() + "\",\"password\":\"" + ADMIN_PASSWORD + "\"}");
	}

	private static MockHttpServletRequestBuilder memberLogin(Member member) {
		return post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"identifier\":\"" + member.getEmail() + "\",\"password\":\"" + MEMBER_PASSWORD + "\"}");
	}

	private static MockHttpServletRequestBuilder preflight(String path, String origin) {
		return options(path).header(HttpHeaders.ORIGIN, origin)
				.header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
				.header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type");
	}
}
