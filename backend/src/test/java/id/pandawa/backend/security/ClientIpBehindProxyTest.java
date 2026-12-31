package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

/**
 * PP-06 (4): IP klien yang dipakai pembatas = IP pengguna asli di balik rantai production Caddy -> Nginx -> backend,
 * diuji lewat Tomcat sungguhan (port acak), bukan MockMvc.
 * <p>
 * Caddy (reverse_proxy) MENIMPA X-Forwarded-For dari klien yang tidak dipercaya dengan IP klien; Nginx menambahkan IP
 * Caddy ({@code $proxy_add_x_forwarded_for}); backend menerima koneksi dari Nginx (IP jaringan Docker). Tomcat
 * RemoteIpValve ({@code server.forward-headers-strategy=native}) membaca header dari kanan dan melewati IP proxy
 * internal (10/8, 172.16/12, 192.168/16, 127/8, ...), sehingga {@code getRemoteAddr()} = IP klien asli.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.auth.cookie-secure=false" })
@ActiveProfiles("dev")
class ClientIpBehindProxyTest {

	private static final String CADDY_IP = "172.18.0.5";

	@LocalServerPort
	private int port;
	@Autowired
	private JdbcTemplate jdbc;

	private final HttpClient http = HttpClient.newHttpClient();

	@Test
	void clientIpIsTakenFromTheForwardedChain() throws Exception {
		String clientIp = "198.51.100." + (1 + (int) (Math.random() * 250));
		failLogin(clientIp + ", " + CADDY_IP);
		assertThat(recorded(clientIp)).as("hitungan per IP memakai IP klien asli").isTrue();
		assertThat(recorded(CADDY_IP)).as("bukan IP proxy").isFalse();
		assertThat(recorded("127.0.0.1")).as("bukan IP koneksi langsung (Nginx)").isFalse();
	}

	@Test
	void valueInjectedByTheClientIsIgnoredWhenAProxyAppendsTheRealIp() throws Exception {
		// Klien mengirim X-Forwarded-For palsu; proxy di depannya menambahkan IP asli di sebelah kanan
		String spoofed = "192.0.2." + (1 + (int) (Math.random() * 250));
		String real = "198.51.100." + (1 + (int) (Math.random() * 250));
		failLogin(spoofed + ", " + real + ", " + CADDY_IP);
		assertThat(recorded(real)).isTrue();
		assertThat(recorded(spoofed)).isFalse();
	}

	private void failLogin(String forwardedFor) throws Exception {
		HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/auth/login"))
				.header("Content-Type", "application/json")
				.header("Origin", "http://localhost:5173")
				.header("X-Forwarded-For", forwardedFor)
				.header("X-Forwarded-Proto", "https")
				.POST(HttpRequest.BodyPublishers.ofString(
						"{\"identifier\":\"tidak-ada-" + UUID.randomUUID() + "@uji.local\",\"password\":\"salah\"}"))
				.build();
		HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
		assertThat(response.statusCode()).isEqualTo(401);
	}

	private boolean recorded(String ip) {
		return jdbc.queryForObject("SELECT count(*) FROM auth_attempt WHERE key_hash = ?", Long.class,
				AttemptLimiter.keyHash(LoginThrottle.MEMBER_IP, ip)) > 0;
	}
}
