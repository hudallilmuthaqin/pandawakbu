package id.pandawa.backend.config;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Set;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;
import org.springframework.web.util.WebUtils;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import id.pandawa.backend.security.AccountTokenConverter;
import id.pandawa.backend.security.AllowedOrigins;
import id.pandawa.backend.security.AuthCookies;
import id.pandawa.backend.security.OriginCheckFilter;
import id.pandawa.backend.security.TokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.Cookie;
import lombok.RequiredArgsConstructor;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

	/** Minimal 256 bit untuk HMAC-SHA256. */
	private static final int MIN_SECRET_BYTES = 32;

	private final AccountTokenConverter accountTokenConverter;
	private final AllowedOrigins allowedOrigins;

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, JwtDecoder jwtDecoder,
			@Value("${server.port:8080}") int serverPort, @Value("${management.server.port:-1}") int managementPort) throws Exception {
		http
				// API stateless tanpa CSRF token: perlindungan CSRF memakai pengecekan header Origin/Referer per area
				// (OriginCheckFilter), karena SameSite=Lax menganggap domain utama & subdomain admin. "same-site"
				.csrf(csrf -> csrf.disable())
				.cors(cors -> cors.configurationSource(corsConfigurationSource()))
				.addFilterAfter(new OriginCheckFilter(allowedOrigins), CorsFilter.class)
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/register", "/api/auth/logout").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/admin/auth/login", "/api/admin/auth/logout").permitAll()
						.requestMatchers("/actuator/health", "/error").permitAll()
						// Actuator (metrik pool Hikari dll.) hanya lewat port manajemen yang mendengarkan 127.0.0.1
						.requestMatchers(managementPortOnly(serverPort, managementPort)).permitAll()
						// Syarat & Ketentuan dibaca di halaman registrasi, sebelum punya akun
						.requestMatchers(HttpMethod.GET, "/api/terms/*").permitAll()
						// Halaman sambutan sebelum login: ringkasan event/informasi/latihan beserta gambar poster-nya
						.requestMatchers(HttpMethod.GET, "/api/public/**", "/api/files/events/*", "/api/files/news/*").permitAll()
						// Panel admin hanya untuk token admin; gambar boleh dilihat member maupun admin
						// (FileController membatasi member PENDING hanya ke foto profilnya sendiri)
						// 2FA wajib: admin yang belum menyiapkan 2FA hanya boleh melihat akunnya & menyiapkan 2FA
						.requestMatchers(HttpMethod.GET, "/api/admin/auth/me")
								.hasAnyRole(TokenService.ROLE_ADMIN, TokenService.ROLE_ADMIN_SETUP)
						.requestMatchers(HttpMethod.POST, "/api/admin/auth/2fa/setup", "/api/admin/auth/2fa/enable")
								.hasAnyRole(TokenService.ROLE_ADMIN, TokenService.ROLE_ADMIN_SETUP)
						.requestMatchers("/api/admin/**").hasRole(TokenService.ROLE_ADMIN)
						.requestMatchers("/api/files/**").hasAnyRole(TokenService.ROLE_MEMBER, TokenService.ROLE_PENDING, TokenService.ROLE_ADMIN)
						// Member yang belum disetujui hanya boleh melihat profilnya sendiri & konten umum,
						// bukan data member lain (daftar member, profil member, peserta event)
						.requestMatchers("/api/auth/me", "/api/profile/**", "/api/news/**", "/api/sponsors/**", "/api/organization/**",
								"/api/notifications/**", "/api/club-info", "/api/push/**")
								.hasAnyRole(TokenService.ROLE_MEMBER, TokenService.ROLE_PENDING)
						.requestMatchers(HttpMethod.GET, "/api/events", "/api/events/*")
								.hasAnyRole(TokenService.ROLE_MEMBER, TokenService.ROLE_PENDING)
						.anyRequest().hasRole(TokenService.ROLE_MEMBER))
				.oauth2ResourceServer(oauth -> oauth
						.bearerTokenResolver(tokenResolver(jwtDecoder))
						.jwt(jwt -> jwt.jwtAuthenticationConverter(accountTokenConverter)));
		return http.build();
	}

	/**
	 * Request yang masuk lewat port manajemen Actuator (management.server.port, terikat ke 127.0.0.1 - lihat
	 * application.properties). Tidak pernah cocok bila port manajemen tidak diatur / sama dengan port aplikasi,
	 * jadi /actuator/metrics tidak pernah terbuka tanpa login di port publik.
	 */
	static RequestMatcher managementPortOnly(int serverPort, int managementPort) {
		boolean separate = managementPort > 0 && managementPort != serverPort;
		return request -> separate && request.getLocalPort() == managementPort;
	}

	/**
	 * CORS dipisah per area: origin admin hanya untuk /api/admin/**, origin member untuk API member.
	 * Gambar (/api/files/**) dipakai kedua aplikasi. Urutan pendaftaran penting: pola pertama yang cocok yang dipakai.
	 */
	private CorsConfigurationSource corsConfigurationSource() {
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/admin/**", cors(allowedOrigins.admin()));
		source.registerCorsConfiguration("/api/files/**", cors(allowedOrigins.all()));
		source.registerCorsConfiguration("/api/**", cors(allowedOrigins.member()));
		return source;
	}

	private static CorsConfiguration cors(Set<String> origins) {
		CorsConfiguration config = new CorsConfiguration();
		// Daftar origin persis (bukan pola) karena cookie login ikut terkirim
		config.setAllowedOrigins(List.copyOf(origins));
		config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
		config.setAllowedHeaders(List.of("*"));
		config.setAllowCredentials(true);
		config.setMaxAge(1800L);
		return config;
	}

	/** Endpoint tanpa login: token di cookie diabaikan, agar cookie lama yang kedaluwarsa tidak menghalangi login ulang. */
	private static final Set<String> PUBLIC_AUTH_PATHS = Set.of(
			"/api/auth/login", "/api/auth/register", "/api/auth/logout",
			"/api/admin/auth/login", "/api/admin/auth/logout");

	/**
	 * Pilih token sesuai area: /api/admin/** memakai cookie admin, /api/files/** menerima keduanya,
	 * selebihnya cookie member. Kalau tidak ada cookie, coba header Authorization: Bearer.
	 */
	private BearerTokenResolver tokenResolver(JwtDecoder jwtDecoder) {
		DefaultBearerTokenResolver headerResolver = new DefaultBearerTokenResolver();
		return request -> {
			String path = request.getRequestURI();
			if (PUBLIC_AUTH_PATHS.contains(path) || path.startsWith("/api/public/")) {
				return null;
			}
			String token;
			if (path.startsWith("/api/admin/")) {
				token = cookieValue(request, AuthCookies.ADMIN_NAME);
			} else if (path.startsWith("/api/files/")) {
				// Browser admin bisa juga menyimpan cookie member lama yang sudah tidak berlaku (logout / ganti password);
				// pakai cookie yang masih valid agar gambar di panel admin tidak gagal dimuat (401)
				token = firstValid(jwtDecoder, cookieValue(request, AuthCookies.NAME), cookieValue(request, AuthCookies.ADMIN_NAME));
			} else {
				token = cookieValue(request, AuthCookies.NAME);
			}
			return token != null ? token : headerResolver.resolve(request);
		};
	}

	/** Token pertama yang lolos pengecekan yang sama dengan request biasa (tanda tangan, masa berlaku, sesi di database). */
	private String firstValid(JwtDecoder jwtDecoder, String... tokens) {
		for (String token : tokens) {
			if (token == null) continue;
			try {
				accountTokenConverter.convert(jwtDecoder.decode(token));
				return token;
			} catch (JwtException | AuthenticationException e) {
				// coba token berikutnya
			}
		}
		return null;
	}

	private static String cookieValue(HttpServletRequest request, String name) {
		Cookie cookie = WebUtils.getCookie(request, name);
		return cookie != null && !cookie.getValue().isBlank() ? cookie.getValue() : null;
	}

	/** Aplikasi menolak start tanpa JWT_SECRET yang cukup panjang: kunci yang mudah ditebak = token admin bisa dipalsukan. */
	@Bean
	SecretKey jwtSecretKey(@Value("${app.jwt.secret:}") String secret) {
		byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
		if (bytes.length < MIN_SECRET_BYTES) {
			throw new IllegalStateException("JWT_SECRET belum diisi atau kurang dari " + MIN_SECRET_BYTES
					+ " karakter. Buat dengan: openssl rand -base64 48");
		}
		return new SecretKeySpec(bytes, "HmacSHA256");
	}

	@Bean
	JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
		return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
	}

	@Bean
	JwtDecoder jwtDecoder(SecretKey jwtSecretKey) {
		return NimbusJwtDecoder.withSecretKey(jwtSecretKey).macAlgorithm(MacAlgorithm.HS256).build();
	}

	@Bean
	PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}
}
