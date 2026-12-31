package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.MemberRepository;

/**
 * PP-06: login gagal tidak lagi bisa dipakai orang lain untuk MENGUNCI akun member/admin. Penyerang di jaringannya
 * sendiri ditunda makin lama, pemilik akun dari jaringan lain tetap bisa masuk; serangan dari banyak IP hanya
 * menyebabkan penundaan singkat (maks. 60 detik), bukan penguncian 15 menit.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.auth.cookie-secure=false" })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class LoginThrottleIntegrationTest {

	private static final String ORIGIN = "http://localhost:5173";
	private static final String PASSWORD = "PasswordBenar123";

	@Autowired
	private MockMvc mvc;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private AdminUserRepository adminUserRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;

	@Test
	void attackerCannotLockOutMemberOnAnotherNetwork() throws Exception {
		Member victim = newMember();
		String attackerIp = randomIp();
		for (int i = 0; i < 5; i++) {
			mvc.perform(memberLogin(victim.getEmail(), "salah", attackerIp)).andExpect(status().isUnauthorized());
		}
		// Penyerang sendiri ditunda (progresif, mulai 30 detik)
		MockHttpServletResponse blocked = mvc.perform(memberLogin(victim.getEmail(), "salah", attackerIp))
				.andExpect(status().isTooManyRequests()).andReturn().getResponse();
		assertThat(blocked.getHeader(HttpHeaders.RETRY_AFTER)).isEqualTo("30");
		// Pemilik akun dari jaringan lain tetap bisa login (dulu: terkunci 15 menit)
		mvc.perform(memberLogin(victim.getEmail(), PASSWORD, randomIp())).andExpect(status().isOk());
	}

	@Test
	void attackFromManyIpsOnlyDelaysTheAccountBriefly() throws Exception {
		Member victim = newMember();
		for (int i = 0; i < 10; i++) {
			mvc.perform(memberLogin(victim.getEmail(), "salah", randomIp())).andExpect(status().isUnauthorized());
		}
		MockHttpServletResponse delayed = mvc.perform(memberLogin(victim.getEmail(), PASSWORD, randomIp()))
				.andExpect(status().isTooManyRequests()).andReturn().getResponse();
		assertThat(Integer.parseInt(delayed.getHeader(HttpHeaders.RETRY_AFTER))).isBetween(1, 60);
	}

	@Test
	void emailAndMemberNumberShareOneCounter() throws Exception {
		Member victim = newMember();
		victim.setMemberNumber("UJI" + UUID.randomUUID().toString().replace("-", "").substring(0, 20).toUpperCase());
		victim = memberRepository.saveAndFlush(victim);
		String ip = randomIp();
		for (int i = 0; i < 3; i++) mvc.perform(memberLogin(victim.getEmail(), "salah", ip)).andExpect(status().isUnauthorized());
		for (int i = 0; i < 2; i++) mvc.perform(memberLogin(victim.getMemberNumber(), "salah", ip)).andExpect(status().isUnauthorized());
		mvc.perform(memberLogin(victim.getMemberNumber(), "salah", ip)).andExpect(status().isTooManyRequests());
	}

	@Test
	void successfulLoginResetsTheCounter() throws Exception {
		Member member = newMember();
		String ip = randomIp();
		for (int i = 0; i < 4; i++) mvc.perform(memberLogin(member.getEmail(), "salah", ip)).andExpect(status().isUnauthorized());
		mvc.perform(memberLogin(member.getEmail(), PASSWORD, ip)).andExpect(status().isOk());
		for (int i = 0; i < 4; i++) mvc.perform(memberLogin(member.getEmail(), "salah", ip)).andExpect(status().isUnauthorized());
		mvc.perform(memberLogin(member.getEmail(), PASSWORD, ip)).andExpect(status().isOk());
	}

	@Test
	void attackerCannotLockOutAdmin() throws Exception {
		AdminUser admin = newAdmin();
		String attackerIp = randomIp();
		for (int i = 0; i < 5; i++) {
			mvc.perform(adminLogin(admin.getUsername(), "salah", attackerIp)).andExpect(status().isUnauthorized());
		}
		mvc.perform(adminLogin(admin.getUsername(), "salah", attackerIp)).andExpect(status().isTooManyRequests());
		mvc.perform(adminLogin(admin.getUsername(), PASSWORD, randomIp())).andExpect(status().isOk());
	}

	private Member newMember() {
		Member member = new Member();
		member.setFullName("Member Uji Pembatas");
		member.setEmail("pembatas-" + UUID.randomUUID() + "@contoh.id");
		member.setPasswordHash(passwordEncoder.encode(PASSWORD));
		member.setStatus(MemberStatus.ACTIVE);
		return memberRepository.saveAndFlush(member);
	}

	private AdminUser newAdmin() {
		AdminUser admin = new AdminUser();
		admin.setUsername("ujipembatas-" + UUID.randomUUID().toString().substring(0, 8));
		admin.setFullName("Admin Uji Pembatas");
		admin.setPasswordHash(passwordEncoder.encode(PASSWORD));
		return adminUserRepository.save(admin);
	}

	/** IP acak dari blok dokumentasi (TEST-NET-3) agar tidak bertabrakan dengan catatan test lain di database. */
	private static String randomIp() {
		ThreadLocalRandom r = ThreadLocalRandom.current();
		return "203.0." + r.nextInt(0, 256) + "." + r.nextInt(1, 255);
	}

	private static MockHttpServletRequestBuilder memberLogin(String identifier, String password, String ip) {
		return withIp(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"identifier\":\"" + identifier + "\",\"password\":\"" + password + "\"}"), ip);
	}

	private static MockHttpServletRequestBuilder adminLogin(String username, String password, String ip) {
		return withIp(post("/api/admin/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}"), ip);
	}

	private static MockHttpServletRequestBuilder withIp(MockHttpServletRequestBuilder builder, String ip) {
		return builder.header(HttpHeaders.ORIGIN, ORIGIN).with(request -> {
			request.setRemoteAddr(ip);
			return request;
		});
	}
}
