package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Base64;

import org.junit.jupiter.api.Test;

class SecretCipherTest {

	static final String TEST_KEY = "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=";
	private final SecretCipher cipher = new SecretCipher(TEST_KEY);

	@Test
	void encryptsAndDecryptsWithRandomIv() {
		String secret = Totp.newSecret();
		String a = cipher.encrypt(secret, SecretCipher.CTX_TOTP_SECRET);
		String b = cipher.encrypt(secret, SecretCipher.CTX_TOTP_SECRET);

		assertThat(a).startsWith(SecretCipher.PREFIX).doesNotContain(secret).isNotEqualTo(b);
		assertThat(SecretCipher.isEncrypted(a)).isTrue();
		assertThat(cipher.decrypt(a, SecretCipher.CTX_TOTP_SECRET)).isEqualTo(secret);
		assertThat(cipher.decrypt(b, SecretCipher.CTX_TOTP_SECRET)).isEqualTo(secret);
		// muat di kolom VARCHAR(255)
		assertThat(a.length()).isLessThanOrEqualTo(255);
	}

	@Test
	void rejectsPlaintextTamperingWrongContextAndWrongKey() {
		String sealed = cipher.encrypt("JBSWY3DPEHPK3PXP", SecretCipher.CTX_TOTP_SECRET);

		assertThatThrownBy(() -> cipher.decrypt("JBSWY3DPEHPK3PXP", SecretCipher.CTX_TOTP_SECRET))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> cipher.decrypt(sealed, SecretCipher.CTX_VAPID_PRIVATE_KEY))
				.isInstanceOf(IllegalStateException.class);

		byte[] raw = Base64.getDecoder().decode(sealed.substring(SecretCipher.PREFIX.length()));
		raw[raw.length - 1] ^= 1;
		String tampered = SecretCipher.PREFIX + Base64.getEncoder().encodeToString(raw);
		assertThatThrownBy(() -> cipher.decrypt(tampered, SecretCipher.CTX_TOTP_SECRET))
				.isInstanceOf(IllegalStateException.class);

		SecretCipher other = new SecretCipher(Base64.getEncoder().encodeToString(new byte[32]));
		assertThatThrownBy(() -> other.decrypt(sealed, SecretCipher.CTX_TOTP_SECRET))
				.isInstanceOf(IllegalStateException.class);
	}

	@Test
	void refusesToStartWithoutValidKey() {
		assertThatThrownBy(() -> new SecretCipher("")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new SecretCipher("bukan-base64!")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> new SecretCipher(Base64.getEncoder().encodeToString(new byte[16])))
				.isInstanceOf(IllegalStateException.class);
	}

	@Test
	void nullStaysNull() {
		assertThat(cipher.encrypt(null, SecretCipher.CTX_TOTP_SECRET)).isNull();
		assertThat(cipher.decrypt(null, SecretCipher.CTX_TOTP_SECRET)).isNull();
	}
}
