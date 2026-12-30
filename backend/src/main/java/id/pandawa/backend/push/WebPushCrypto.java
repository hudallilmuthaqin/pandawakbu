package id.pandawa.backend.push;

import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPrivateKeySpec;
import java.security.spec.ECPublicKeySpec;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Kriptografi Web Push tanpa library tambahan: kunci P-256, token VAPID (RFC 8292),
 * dan enkripsi isi pesan "aes128gcm" (RFC 8291 / RFC 8188).
 */
public final class WebPushCrypto {

	private static final SecureRandom RANDOM = new SecureRandom();
	private static final Base64.Encoder B64URL = Base64.getUrlEncoder().withoutPadding();
	private static final Base64.Decoder B64URL_DECODER = Base64.getUrlDecoder();
	private static final ECParameterSpec P256 = p256();

	private WebPushCrypto() {
	}

	public static String b64(byte[] bytes) {
		return B64URL.encodeToString(bytes);
	}

	/** Terima base64url maupun base64 biasa (dengan / tanpa padding). */
	public static byte[] unb64(String value) {
		String v = value.trim().replace('+', '-').replace('/', '_');
		while (v.endsWith("=")) v = v.substring(0, v.length() - 1);
		return B64URL_DECODER.decode(v);
	}

	// ===== Kunci =====

	public static KeyPair generateKeyPair() throws GeneralSecurityException {
		KeyPairGenerator gen = KeyPairGenerator.getInstance("EC");
		gen.initialize(new ECGenParameterSpec("secp256r1"), RANDOM);
		return gen.generateKeyPair();
	}

	/** Titik publik tak-terkompresi 65 byte: 0x04 || X || Y. */
	public static byte[] rawPublic(ECPublicKey key) {
		byte[] out = new byte[65];
		out[0] = 0x04;
		System.arraycopy(fixed32(key.getW().getAffineX()), 0, out, 1, 32);
		System.arraycopy(fixed32(key.getW().getAffineY()), 0, out, 33, 32);
		return out;
	}

	public static byte[] rawPrivate(ECPrivateKey key) {
		return fixed32(key.getS());
	}

	public static ECPublicKey publicFromRaw(byte[] raw) throws GeneralSecurityException {
		if (raw.length != 65 || raw[0] != 0x04) throw new GeneralSecurityException("Kunci publik P-256 tidak valid");
		BigInteger x = new BigInteger(1, Arrays.copyOfRange(raw, 1, 33));
		BigInteger y = new BigInteger(1, Arrays.copyOfRange(raw, 33, 65));
		return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(new ECPoint(x, y), P256));
	}

	public static ECPrivateKey privateFromRaw(byte[] raw) throws GeneralSecurityException {
		return (ECPrivateKey) KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(new BigInteger(1, raw), P256));
	}

	// ===== VAPID =====

	/** Token JWT ES256 untuk header "Authorization: vapid t=..., k=...". */
	public static String vapidJwt(String audience, String subject, long expiresAtEpochSecond, ECPrivateKey key) throws GeneralSecurityException {
		String header = b64("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
		String claims = b64(("{\"aud\":\"" + audience + "\",\"exp\":" + expiresAtEpochSecond + ",\"sub\":\"" + subject + "\"}")
				.getBytes(StandardCharsets.UTF_8));
		String signingInput = header + "." + claims;
		Signature signer = Signature.getInstance("SHA256withECDSAinP1363Format");
		signer.initSign(key);
		signer.update(signingInput.getBytes(StandardCharsets.US_ASCII));
		return signingInput + "." + b64(signer.sign());
	}

	// ===== Enkripsi isi pesan (aes128gcm) =====

	/**
	 * @param uaPublicRaw kunci "p256dh" dari browser (65 byte)
	 * @param authSecret  kunci "auth" dari browser (16 byte)
	 * @return badan request siap kirim (header aes128gcm + ciphertext)
	 */
	public static byte[] encrypt(byte[] plaintext, byte[] uaPublicRaw, byte[] authSecret) throws GeneralSecurityException {
		byte[] salt = new byte[16];
		RANDOM.nextBytes(salt);
		return encrypt(plaintext, uaPublicRaw, authSecret, salt, generateKeyPair());
	}

	/** Versi dengan salt & kunci pengirim tetap, untuk diuji terhadap contoh RFC 8291. */
	static byte[] encrypt(byte[] plaintext, byte[] uaPublicRaw, byte[] authSecret, byte[] salt, KeyPair ephemeral)
			throws GeneralSecurityException {
		ECPublicKey uaPublic = publicFromRaw(uaPublicRaw);
		byte[] asPublicRaw = rawPublic((ECPublicKey) ephemeral.getPublic());

		KeyAgreement agreement = KeyAgreement.getInstance("ECDH");
		agreement.init(ephemeral.getPrivate());
		agreement.doPhase(uaPublic, true);
		byte[] ecdhSecret = agreement.generateSecret();

		// IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info" || 0x00 || ua_public || as_public, 32)
		byte[] keyInfo = concat("WebPush: info".getBytes(StandardCharsets.US_ASCII), new byte[] { 0 }, uaPublicRaw, asPublicRaw);
		byte[] ikm = hkdf(authSecret, ecdhSecret, keyInfo, 32);

		byte[] cek = hkdf(salt, ikm, concat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.US_ASCII), new byte[] { 0 }), 16);
		byte[] nonce = hkdf(salt, ikm, concat("Content-Encoding: nonce".getBytes(StandardCharsets.US_ASCII), new byte[] { 0 }), 12);

		// Satu record: isi pesan + pembatas 0x02 (record terakhir), tanpa padding
		Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
		cipher.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
		byte[] ciphertext = cipher.doFinal(concat(plaintext, new byte[] { 2 }));

		ByteBuffer header = ByteBuffer.allocate(16 + 4 + 1 + asPublicRaw.length);
		header.put(salt).putInt(4096).put((byte) asPublicRaw.length).put(asPublicRaw);
		return concat(header.array(), ciphertext);
	}

	// ===== Helper =====

	/** HKDF-SHA256 (extract + expand, panjang ≤ 32). */
	static byte[] hkdf(byte[] salt, byte[] ikm, byte[] info, int length) throws GeneralSecurityException {
		Mac mac = Mac.getInstance("HmacSHA256");
		mac.init(new SecretKeySpec(salt, "HmacSHA256"));
		byte[] prk = mac.doFinal(ikm);
		mac.init(new SecretKeySpec(prk, "HmacSHA256"));
		mac.update(info);
		mac.update((byte) 1);
		return Arrays.copyOf(mac.doFinal(), length);
	}

	private static byte[] fixed32(BigInteger value) {
		byte[] bytes = value.toByteArray();
		if (bytes.length == 32) return bytes;
		byte[] out = new byte[32];
		if (bytes.length > 32) System.arraycopy(bytes, bytes.length - 32, out, 0, 32);
		else System.arraycopy(bytes, 0, out, 32 - bytes.length, bytes.length);
		return out;
	}

	private static byte[] concat(byte[]... parts) {
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		for (byte[] p : parts) out.writeBytes(p);
		return out.toByteArray();
	}

	private static ECParameterSpec p256() {
		try {
			AlgorithmParameters params = AlgorithmParameters.getInstance("EC");
			params.init(new ECGenParameterSpec("secp256r1"));
			return params.getParameterSpec(ECParameterSpec.class);
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException(e);
		}
	}
}
