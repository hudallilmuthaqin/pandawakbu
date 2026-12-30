package id.pandawa.backend.security;

import java.util.Optional;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;

/** Membaca token dari cookie di endpoint publik (logout), di mana Spring Security tidak memprosesnya. */
@Component
@RequiredArgsConstructor
public class SessionTokens {

	private final JwtDecoder jwtDecoder;

	/** Token dengan jenis akun (role) tersebut yang tanda tangan & masa berlakunya valid; kosong kalau tidak. */
	public Optional<Jwt> decode(String token, String role) {
		if (token == null || token.isBlank()) return Optional.empty();
		try {
			Jwt jwt = jwtDecoder.decode(token);
			Long.valueOf(jwt.getSubject());
			return role.equals(jwt.getClaimAsString(TokenService.ROLE_CLAIM)) ? Optional.of(jwt) : Optional.empty();
		} catch (JwtException | NumberFormatException e) {
			return Optional.empty();
		}
	}
}
