package id.pandawa.backend.security;

import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.OptionalLong;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * Kode verifikasi 2 langkah TOTP (RFC 6238): 6 digit, berganti tiap 30 detik,
 * cocok dengan Google Authenticator, Microsoft Authenticator, Authy, dll.
 */
public final class Totp {

	private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
	private static final int PERIOD_SECONDS = 30;
	private static final int DIGITS = 6;
	/** Toleransi jam HP yang sedikit meleset: kode 30 detik sebelum/sesudah juga diterima. */
	private static final int ALLOWED_DRIFT_STEPS = 1;
	private static final SecureRandom RANDOM = new SecureRandom();

	private Totp() {
	}

	public static String newSecret() {
		byte[] bytes = new byte[20];
		RANDOM.nextBytes(bytes);
		return base32(bytes);
	}

	public static String otpauthUri(String issuer, String account, String secret) {
		String label = URLEncoder.encode(issuer + ":" + account, StandardCharsets.UTF_8).replace("+", "%20");
		String encodedIssuer = URLEncoder.encode(issuer, StandardCharsets.UTF_8).replace("+", "%20");
		return "otpauth://totp/" + label + "?secret=" + secret + "&issuer=" + encodedIssuer
				+ "&algorithm=SHA1&digits=" + DIGITS + "&period=" + PERIOD_SECONDS;
	}

	/**
	 * Langkah waktu dari kode yang cocok, atau kosong kalau kode salah / sudah pernah dipakai
	 * (langkahnya tidak lebih baru dari lastUsedStep).
	 */
	public static OptionalLong verify(String secret, String code, Long lastUsedStep) {
		if (secret == null || code == null) return OptionalLong.empty();
		String digits = code.replaceAll("\\s", "");
		if (!digits.matches("\\d{" + DIGITS + "}")) return OptionalLong.empty();
		byte[] key = unbase32(secret);
		long now = Instant.now().getEpochSecond() / PERIOD_SECONDS;
		for (long step = now - ALLOWED_DRIFT_STEPS; step <= now + ALLOWED_DRIFT_STEPS; step++) {
			if (lastUsedStep != null && step <= lastUsedStep) continue;
			if (MessageDigest.isEqual(codeAt(key, step).getBytes(StandardCharsets.US_ASCII),
					digits.getBytes(StandardCharsets.US_ASCII))) {
				return OptionalLong.of(step);
			}
		}
		return OptionalLong.empty();
	}

	private static String codeAt(byte[] key, long step) {
		try {
			Mac mac = Mac.getInstance("HmacSHA1");
			mac.init(new SecretKeySpec(key, "HmacSHA1"));
			byte[] hash = mac.doFinal(ByteBuffer.allocate(8).putLong(step).array());
			int offset = hash[hash.length - 1] & 0x0f;
			int binary = ((hash[offset] & 0x7f) << 24) | ((hash[offset + 1] & 0xff) << 16)
					| ((hash[offset + 2] & 0xff) << 8) | (hash[offset + 3] & 0xff);
			return String.format("%0" + DIGITS + "d", binary % (int) Math.pow(10, DIGITS));
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}

	private static String base32(byte[] data) {
		StringBuilder out = new StringBuilder();
		int buffer = 0;
		int bits = 0;
		for (byte b : data) {
			buffer = (buffer << 8) | (b & 0xff);
			bits += 8;
			while (bits >= 5) {
				out.append(BASE32.charAt((buffer >> (bits - 5)) & 31));
				bits -= 5;
			}
		}
		if (bits > 0) out.append(BASE32.charAt((buffer << (5 - bits)) & 31));
		return out.toString();
	}

	private static byte[] unbase32(String text) {
		ByteBuffer out = ByteBuffer.allocate(text.length() * 5 / 8);
		int buffer = 0;
		int bits = 0;
		for (char c : text.toUpperCase().toCharArray()) {
			int value = BASE32.indexOf(c);
			if (value < 0) continue;
			buffer = (buffer << 5) | value;
			bits += 5;
			if (bits >= 8) {
				out.put((byte) (buffer >> (bits - 8)));
				bits -= 8;
			}
		}
		byte[] result = new byte[out.position()];
		out.flip().get(result);
		return result;
	}
}
