package id.pandawa.backend.security;

import java.io.IOException;
import java.util.Set;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.WebUtils;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

/**
 * Perlindungan CSRF berbasis Origin untuk request yang mengubah data (POST/PUT/PATCH/DELETE).
 * <p>
 * Cookie SameSite=Lax saja tidak cukup: domain utama dan subdomain admin. dianggap "same-site", sehingga skrip di
 * aplikasi member (mis. lewat XSS) bisa memanggil API admin dengan cookie admin. Filter ini memeriksa asal request:
 * <ul>
 * <li>{@code /api/admin/**} hanya dari origin admin ({@code ADMIN_ALLOWED_ORIGINS});</li>
 * <li>API lain hanya dari origin member ({@code MEMBER_ALLOWED_ORIGINS}).</li>
 * </ul>
 * Browser selalu mengirim header {@code Origin} untuk fetch/form yang mengubah data. Kalau tidak ada, dipakai origin dari
 * header {@code Referer}. Kalau keduanya tidak ada: request yang membawa cookie login ditolak (bukan dari browser yang
 * wajar), sedangkan request tanpa cookie (mis. klien non-browser dengan header Authorization) tidak bisa dipakai untuk
 * CSRF sehingga diteruskan.
 * <p>
 * Sengaja bukan bean Spring (dibuat di SecurityConfig) agar tidak ikut terdaftar dua kali sebagai filter servlet.
 */
@Slf4j
public class OriginCheckFilter extends OncePerRequestFilter {

	private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");
	private static final String ADMIN_PREFIX = "/api/admin";

	private final AllowedOrigins allowedOrigins;

	public OriginCheckFilter(AllowedOrigins allowedOrigins) {
		this.allowedOrigins = allowedOrigins;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		if (SAFE_METHODS.contains(request.getMethod())) {
			chain.doFilter(request, response);
			return;
		}
		String path = request.getRequestURI().substring(request.getContextPath().length());
		boolean adminArea = path.equals(ADMIN_PREFIX) || path.startsWith(ADMIN_PREFIX + "/");
		Set<String> allowed = adminArea ? allowedOrigins.admin() : allowedOrigins.member();

		String originHeader = request.getHeader(HttpHeaders.ORIGIN);
		String source;
		if (originHeader != null) {
			source = AllowedOrigins.normalize(originHeader); // "null" / nilai aneh -> null -> ditolak
		} else {
			String referer = request.getHeader(HttpHeaders.REFERER);
			if (referer == null) {
				if (!hasAuthCookie(request)) {
					chain.doFilter(request, response);
					return;
				}
				reject(request, response, "(tanpa Origin/Referer)", adminArea);
				return;
			}
			source = AllowedOrigins.normalize(referer);
		}

		if (source != null && allowed.contains(source)) {
			chain.doFilter(request, response);
		} else {
			reject(request, response, originHeader != null ? originHeader : "Referer " + source, adminArea);
		}
	}

	private static boolean hasAuthCookie(HttpServletRequest request) {
		return present(WebUtils.getCookie(request, AuthCookies.NAME)) || present(WebUtils.getCookie(request, AuthCookies.ADMIN_NAME));
	}

	private static boolean present(Cookie cookie) {
		return cookie != null && !cookie.getValue().isBlank();
	}

	private static void reject(HttpServletRequest request, HttpServletResponse response, String source, boolean adminArea)
			throws IOException {
		log.warn("Request {} {} ditolak: asal {} tidak diizinkan untuk area {}", request.getMethod(), request.getRequestURI(),
				sanitize(source), adminArea ? "admin" : "member");
		response.setStatus(HttpStatus.FORBIDDEN.value());
		response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
		response.setCharacterEncoding("UTF-8");
		response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"Forbidden\",\"status\":403,"
				+ "\"detail\":\"Permintaan ditolak: asal permintaan (Origin) tidak diizinkan.\",\"instance\":\""
				+ jsonEscape(request.getRequestURI()) + "\"}");
	}

	/** Header dari luar dicatat seperlunya: tanpa baris baru (log injection) dan dibatasi panjangnya. */
	private static String sanitize(String value) {
		String clean = value.replaceAll("[\\r\\n\\t]", "_");
		return clean.length() > 200 ? clean.substring(0, 200) + "..." : clean;
	}

	private static String jsonEscape(String value) {
		StringBuilder sb = new StringBuilder(value.length());
		for (char c : value.toCharArray()) {
			if (c == '"' || c == '\\') {
				sb.append('\\').append(c);
			} else if (c < 0x20) {
				sb.append(String.format("\\u%04x", (int) c));
			} else {
				sb.append(c);
			}
		}
		return sb.toString();
	}
}
