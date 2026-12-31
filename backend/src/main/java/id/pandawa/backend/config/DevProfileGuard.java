package id.pandawa.backend.config;

import java.net.URI;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * PP-11: menolak start bila profil {@code dev} aktif di lingkungan production.
 * <p>
 * Profil dev menambahkan {@code db/dev-data} ke Flyway (data contoh, password contoh {@code pandawa123} untuk semua
 * member yang belum punya password, log SQL / DEBUG). Di database production itu berarti akun berpassword publik
 * atau Flyway gagal validasi -> crash-loop. Pemeriksaan ini berjalan sebagai {@link EnvironmentPostProcessor},
 * yaitu SEBELUM koneksi database dan Flyway dibuat, sehingga tidak ada satu pun migrasi dev yang sempat jalan.
 * <p>
 * Tanda production: ada origin yang diizinkan ({@code MEMBER_ALLOWED_ORIGINS} / {@code ADMIN_ALLOWED_ORIGINS})
 * berskema {@code https://} dengan host selain localhost. Production wajib memakai origin https domain publik
 * (compose.prod.yaml), sedangkan laptop development memakai {@code http://localhost:5173} / {@code http://IP-LAN:5173}.
 */
public class DevProfileGuard implements EnvironmentPostProcessor, Ordered {

	static final String DEV_PROFILE = "dev";
	/**
	 * Hanya untuk test otomatis yang sengaja memakai origin bergaya production di atas database test (profil dev),
	 * mis. OriginCsrfProtectionTest. Jangan pernah diisi di server.
	 */
	static final String TEST_OVERRIDE = "app.test.allow-dev-profile-with-https-origins";
	static final List<String> ORIGIN_PROPERTIES = List.of("app.origins.member", "app.origins.admin");
	private static final Set<String> LOCAL_HOSTS = Set.of("localhost", "127.0.0.1", "[::1]", "::1");

	@Override
	public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
		if (!Arrays.asList(environment.getActiveProfiles()).contains(DEV_PROFILE)) return;
		if (environment.getProperty(TEST_OVERRIDE, Boolean.class, false)) return;
		List<String> production = new ArrayList<>();
		for (String property : ORIGIN_PROPERTIES) {
			String value = environment.getProperty(property, "");
			for (String origin : value.split(",")) {
				if (isProductionOrigin(origin.trim())) production.add(origin.trim());
			}
		}
		if (!production.isEmpty()) {
			throw new IllegalStateException("Profil 'dev' tidak boleh aktif di production (origin " + production
					+ "). Profil dev menjalankan migrasi data contoh (db/dev-data) dan password contoh. "
					+ "Kosongkan SPRING_PROFILES_ACTIVE di .env server lalu start ulang.");
		}
	}

	/** https:// dengan host publik (bukan localhost / loopback / *.localhost). */
	static boolean isProductionOrigin(String origin) {
		if (origin.isEmpty()) return false;
		try {
			URI uri = URI.create(origin);
			String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
			String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
			if (!"https".equals(scheme)) return false;
			return !(host.isEmpty() || LOCAL_HOSTS.contains(host) || host.endsWith(".localhost"));
		} catch (IllegalArgumentException e) {
			// Origin rusak ditolak oleh AllowedOrigins saat start; di sini anggap production bila diawali https://
			return origin.toLowerCase(Locale.ROOT).startsWith("https://");
		}
	}

	@Override
	public int getOrder() {
		// Setelah file application*.properties & env dibaca (ConfigDataEnvironmentPostProcessor)
		return Ordered.LOWEST_PRECEDENCE;
	}
}
