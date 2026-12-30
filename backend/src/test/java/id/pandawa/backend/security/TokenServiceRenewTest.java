package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;

import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

/** Sesi member diperpanjang selama aplikasi dipakai. */
class TokenServiceRenewTest {

	private final SecretKeySpec key = new SecretKeySpec(
			"kunci-khusus-unit-test-minimal-32-karakter".getBytes(StandardCharsets.UTF_8), "HmacSHA256");
	private final TokenService service = new TokenService(new NimbusJwtEncoder(new ImmutableSecret<>(key)));
	private final JwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();

	private static Jwt token(Duration age, Duration validity, Integer version) {
		Instant issuedAt = Instant.now().minus(age);
		Jwt.Builder builder = Jwt.withTokenValue("lama").header("alg", "HS256")
				.subject("7").claim("name", "Budi").issuedAt(issuedAt).expiresAt(issuedAt.plus(validity));
		if (version != null) builder.claim(TokenService.VERSION_CLAIM, version);
		return builder.build();
	}

	@Test
	void tokenBaruTidakDiganti() {
		assertThat(service.renew(token(Duration.ofHours(1), AuthCookies.MEMBER_VALIDITY, 3))).isEmpty();
	}

	@Test
	void tokenLebihDariSehariDiperpanjangSetahunDenganVersiSesiYangSama() {
		Jwt renewed = decoder.decode(service.renew(token(Duration.ofDays(2), AuthCookies.MEMBER_VALIDITY, 3)).orElseThrow());

		assertThat(renewed.getSubject()).isEqualTo("7");
		assertThat(renewed.getClaimAsString(TokenService.ROLE_CLAIM)).isEqualTo(TokenService.ROLE_MEMBER);
		assertThat(AccountTokenConverter.versionOf(renewed)).isEqualTo(3);
		assertThat(renewed.getExpiresAt()).isAfter(Instant.now().plus(Duration.ofDays(364)));
	}

	@Test
	void sesiPendekLamaLangsungDiperpanjang() {
		assertThat(service.renew(token(Duration.ofMinutes(5), Duration.ofHours(12), 3))).isPresent();
	}

	@Test
	void tokenTanpaVersiSesiTidakDiperpanjang() {
		assertThat(service.renew(token(Duration.ofDays(2), AuthCookies.MEMBER_VALIDITY, null))).isEmpty();
	}
}
