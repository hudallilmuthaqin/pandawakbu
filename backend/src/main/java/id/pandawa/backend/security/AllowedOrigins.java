package id.pandawa.backend.security;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import lombok.extern.slf4j.Slf4j;

/**
 * Daftar origin (scheme://host[:port]) yang boleh memanggil API dengan cookie login, dipisah per area:
 * <ul>
 * <li><b>admin</b> - hanya untuk {@code /api/admin/**} (panel admin, mis. https://admin.pbpandawakbu.com)</li>
 * <li><b>member</b> - untuk API member (semua {@code /api/**} selain {@code /api/admin/**})</li>
 * </ul>
 * Dipakai bersama oleh konfigurasi CORS dan {@link OriginCheckFilter} (perlindungan CSRF berbasis Origin).
 * Pola wildcard ({@code *}) ditolak saat start karena cookie login ikut terkirim (allowCredentials).
 */
@Slf4j
@Component
public class AllowedOrigins {

	private final Set<String> member;
	private final Set<String> admin;

	public AllowedOrigins(@Value("${app.origins.member}") String[] member, @Value("${app.origins.admin}") String[] admin,
			@Value("${CORS_ALLOWED_ORIGINS:}") String legacyCorsOrigins) {
		this.member = parse("MEMBER_ALLOWED_ORIGINS", member);
		this.admin = parse("ADMIN_ALLOWED_ORIGINS", admin);
		if (!legacyCorsOrigins.isBlank()) {
			log.warn("CORS_ALLOWED_ORIGINS tidak dipakai lagi; gunakan MEMBER_ALLOWED_ORIGINS dan ADMIN_ALLOWED_ORIGINS");
		}
		Set<String> overlap = new LinkedHashSet<>(this.member);
		overlap.retainAll(this.admin);
		if (!overlap.isEmpty()) {
			// Wajar di laptop development (panel admin dibuka di localhost:5173/admin), tidak di produksi
			log.warn("Origin {} diizinkan untuk area member SEKALIGUS admin. Di produksi pisahkan: "
					+ "domain utama di MEMBER_ALLOWED_ORIGINS, subdomain admin. di ADMIN_ALLOWED_ORIGINS", overlap);
		}
		log.info("Origin area member: {}; origin area admin: {}", this.member, this.admin);
	}

	public Set<String> member() {
		return member;
	}

	public Set<String> admin() {
		return admin;
	}

	/** Origin area admin dan member sekaligus (mis. untuk gambar di /api/files/** yang dipakai kedua aplikasi). */
	public Set<String> all() {
		Set<String> all = new LinkedHashSet<>(member);
		all.addAll(admin);
		return Collections.unmodifiableSet(all);
	}

	/**
	 * Bentuk baku origin dari header Origin atau URL (mis. header Referer): {@code scheme://host[:port]} huruf kecil,
	 * port bawaan (80/443) dibuang. Hasil {@code null} untuk nilai yang bukan origin http(s) yang sah, termasuk "null".
	 */
	public static String normalize(String value) {
		if (value == null || value.isBlank()) {
			return null;
		}
		try {
			URI uri = new URI(value.trim());
			String scheme = uri.getScheme() == null ? null : uri.getScheme().toLowerCase(Locale.ROOT);
			String host = uri.getHost();
			if (!"http".equals(scheme) && !"https".equals(scheme) || host == null || uri.getRawUserInfo() != null) {
				return null;
			}
			int port = uri.getPort();
			boolean defaultPort = port == -1 || "http".equals(scheme) && port == 80 || "https".equals(scheme) && port == 443;
			return scheme + "://" + host.toLowerCase(Locale.ROOT) + (defaultPort ? "" : ":" + port);
		} catch (URISyntaxException e) {
			return null;
		}
	}

	private static Set<String> parse(String envName, String[] values) {
		Set<String> result = new LinkedHashSet<>();
		Arrays.stream(values).map(String::trim).filter(v -> !v.isEmpty()).forEach(value -> {
			String stripped = value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
			String origin = normalize(stripped);
			if (stripped.contains("*") || origin == null || !hasNoPath(stripped)) {
				throw new IllegalStateException(envName + " berisi nilai yang bukan origin yang sah: '" + value
						+ "'. Tulis lengkap seperti https://pbpandawakbu.com (tanpa path dan tanpa pola *), pisahkan dengan koma.");
			}
			result.add(origin);
		});
		if (result.isEmpty()) {
			throw new IllegalStateException(envName + " belum diisi. Contoh produksi: lihat .env.example");
		}
		return Collections.unmodifiableSet(result);
	}

	private static boolean hasNoPath(String value) {
		try {
			URI uri = new URI(value);
			return (uri.getRawPath() == null || uri.getRawPath().isEmpty()) && uri.getRawQuery() == null && uri.getRawFragment() == null;
		} catch (URISyntaxException e) {
			return false;
		}
	}
}
