package id.pandawa.backend.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.Member;
import lombok.RequiredArgsConstructor;

/**
 * Membuat JWT. Subject = id member atau id admin; claim "role" (MEMBER / ADMIN) menentukan jenis akun,
 * claim "ver" = versi sesi akun. Hak akses sebenarnya selalu dicek ulang ke database (lihat AccountTokenConverter).
 */
@Service
@RequiredArgsConstructor
public class TokenService {

	public static final String ROLE_CLAIM = "role";
	public static final String ROLE_MEMBER = "MEMBER";
	public static final String ROLE_ADMIN = "ADMIN";
	/** Member yang pendaftarannya belum disetujui: hanya boleh melihat profil sendiri & konten umum. */
	public static final String ROLE_PENDING = "PENDING";
	public static final String VERSION_CLAIM = "ver";
	/**
	 * Admin yang belum mengaktifkan verifikasi 2 langkah: hanya boleh membuka endpoint penyiapan 2FA
	 * (/api/admin/auth/me, /2fa/setup, /2fa/enable, logout). Panel admin lainnya ditolak 403.
	 */
	public static final String ROLE_ADMIN_SETUP = "ADMIN_SETUP";
	/** true = sesi admin dibuat setelah kode TOTP terverifikasi (login dengan kode / baru selesai menyiapkan 2FA). */
	public static final String MFA_CLAIM = "mfa";

	/** Token member yang umurnya sudah lewat ini diganti baru, jadi selama aplikasi dipakai sesinya tidak pernah habis. */
	private static final Duration RENEW_AFTER = Duration.ofDays(1);

	private final JwtEncoder jwtEncoder;

	public String issue(Member member) {
		return encode(member.getId(), member.getFullName(), ROLE_MEMBER, member.getTokenVersion(), AuthCookies.MEMBER_VALIDITY);
	}

	/**
	 * Pengganti token member yang sudah lebih dari sehari, atau token lama yang masa berlakunya pendek; kosong bila belum perlu.
	 * Versi sesi disalin dari token (bukan dari database), supaya sesi yang baru saja di-logout tidak hidup lagi.
	 */
	public Optional<String> renew(Jwt jwt) {
		Instant issuedAt = jwt.getIssuedAt();
		Instant expiresAt = jwt.getExpiresAt();
		boolean fresh = issuedAt != null && expiresAt != null
				&& issuedAt.isAfter(Instant.now().minus(RENEW_AFTER))
				&& Duration.between(issuedAt, expiresAt).compareTo(AuthCookies.MEMBER_VALIDITY) >= 0;
		Integer version = AccountTokenConverter.versionOf(jwt);
		if (fresh || version == null) return Optional.empty();
		return Optional.of(encode(Long.valueOf(jwt.getSubject()), jwt.getClaimAsString("name"), ROLE_MEMBER, version,
				AuthCookies.MEMBER_VALIDITY));
	}

	/**
	 * Token admin. Dipanggil hanya setelah kode TOTP terverifikasi (atau untuk admin yang belum punya 2FA, yang
	 * hanya mendapat akses penyiapan 2FA), jadi claim mfa = admin sudah memakai 2FA.
	 */
	public String issueAdmin(AdminUser admin) {
		return encode(admin.getId(), admin.getFullName(), ROLE_ADMIN, admin.getTokenVersion(), AuthCookies.ADMIN_VALIDITY,
				admin.getTotpSecret() != null);
	}

	private String encode(Long subject, String name, String role, int version, Duration validity) {
		return encode(subject, name, role, version, validity, null);
	}

	private String encode(Long subject, String name, String role, int version, Duration validity, Boolean mfa) {
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer("pandawa-backend")
				.issuedAt(now)
				.expiresAt(now.plus(validity))
				.subject(subject.toString())
				.claim("name", name)
				.claim(ROLE_CLAIM, role)
				.claim(VERSION_CLAIM, version)
				.claims(c -> {
					if (mfa != null) c.put(MFA_CLAIM, mfa);
				})
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}
}
