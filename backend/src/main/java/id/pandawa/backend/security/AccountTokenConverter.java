package id.pandawa.backend.security;

import java.util.List;

import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

/**
 * Setiap request, token dicocokkan ulang dengan database: akun harus masih ada, versi sesinya sama
 * (belum logout / ganti password), dan member tidak nonaktif. Hak akses member diambil dari status
 * terbarunya, jadi member yang baru disetujui langsung mendapat akses penuh tanpa login ulang.
 */
@Component
@RequiredArgsConstructor
public class AccountTokenConverter implements Converter<Jwt, AbstractAuthenticationToken> {

	private static final String INVALID = "Sesi login tidak berlaku lagi, silakan login ulang";

	private final MemberRepository memberRepository;
	private final AdminUserRepository adminUserRepository;

	@Override
	@Transactional(readOnly = true)
	public AbstractAuthenticationToken convert(Jwt jwt) {
		Long id = parseId(jwt.getSubject());
		Integer version = versionOf(jwt);
		String role = TokenService.ROLE_ADMIN.equals(jwt.getClaimAsString(TokenService.ROLE_CLAIM))
				? adminRole(id, version, Boolean.TRUE.equals(jwt.getClaimAsBoolean(TokenService.MFA_CLAIM)))
				: memberRole(id, version);
		return new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_" + role)));
	}

	/**
	 * 2FA wajib untuk admin: akses penuh (ADMIN) hanya untuk admin yang 2FA-nya aktif dan sesinya dibuat setelah
	 * kode TOTP terverifikasi (claim mfa). Admin tanpa 2FA hanya mendapat ADMIN_SETUP (menyiapkan 2FA).
	 * Token tanpa claim mfa milik admin yang 2FA-nya aktif (mis. token lama sebelum aturan ini) ditolak -> login ulang.
	 */
	private String adminRole(Long id, Integer version, boolean mfa) {
		AdminUser admin = adminUserRepository.findById(id)
				.filter(a -> version != null && a.getTokenVersion() == version)
				.orElseThrow(() -> new InvalidBearerTokenException(INVALID));
		if (admin.getTotpSecret() == null) return TokenService.ROLE_ADMIN_SETUP;
		if (!mfa) throw new InvalidBearerTokenException(INVALID);
		return TokenService.ROLE_ADMIN;
	}

	private String memberRole(Long id, Integer version) {
		return memberRepository.findById(id)
				.filter(m -> version != null && m.getTokenVersion() == version)
				.filter(m -> m.getStatus() != MemberStatus.INACTIVE)
				.map(m -> m.getStatus() == MemberStatus.ACTIVE ? TokenService.ROLE_MEMBER : TokenService.ROLE_PENDING)
				.orElseThrow(() -> new InvalidBearerTokenException(INVALID));
	}

	/** Versi sesi dari token; null untuk token lama yang dibuat sebelum ada versi sesi (ditolak). */
	public static Integer versionOf(Jwt jwt) {
		Object value = jwt.getClaims().get(TokenService.VERSION_CLAIM);
		return value instanceof Number n ? n.intValue() : null;
	}

	private static Long parseId(String subject) {
		try {
			return Long.valueOf(subject);
		} catch (NumberFormatException | NullPointerException e) {
			throw new InvalidBearerTokenException(INVALID);
		}
	}
}
