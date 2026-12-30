package id.pandawa.backend.security;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;

import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Enkripsi data rahasia yang disimpan di database (kunci TOTP admin, kunci privat VAPID) dengan AES-256-GCM.
 * <p>
 * Kunci 32 byte diambil dari env DATA_ENCRYPTION_KEY (base64), tidak pernah disimpan di repo / database.
 * Aplikasi menolak start tanpa kunci yang valid. Format hasil: {@code enc:v1:<base64(iv 12 byte || ciphertext+tag)>}.
 * Parameter {@code context} (mis. "admin_user.totp_secret") dipakai sebagai AAD, sehingga nilai terenkripsi
 * dari satu kolom tidak bisa dipindah ke kolom lain.
 */
@Component
public class SecretCipher {

	public static final String PREFIX = "enc:v1:";

	/** Konteks (AAD) per kolom: tabel.kolom. */
	public static final String CTX_TOTP_SECRET = "admin_user.totp_secret";
	public static final String CTX_TOTP_PENDING_SECRET = "admin_user.totp_pending_secret";
	public static final String CTX_VAPID_PRIVATE_KEY = "push_vapid_key.private_key";

	private static final int KEY_BYTES = 32;
	private static final int IV_BYTES = 12;
	private static final int TAG_BITS = 128;
	private static final SecureRandom RANDOM = new SecureRandom();

	private final SecretKey key;

	public SecretCipher(@Value("${app.crypto.data-key:}") String base64Key) {
		byte[] bytes;
		try {
			bytes = Base64.getDecoder().decode(base64Key == null ? "" : base64Key.trim());
		} catch (IllegalArgumentException e) {
			bytes = new byte[0];
		}
		if (bytes.length != KEY_BYTES) {
			throw new IllegalStateException("DATA_ENCRYPTION_KEY belum diisi atau bukan base64 dari " + KEY_BYTES
					+ " byte. Buat dengan: openssl rand -base64 32");
		}
		this.key = new SecretKeySpec(bytes, "AES");
	}

	/** Nilai sudah dalam format terenkripsi (dipakai migrasi agar tidak mengenkripsi dua kali). */
	public static boolean isEncrypted(String value) {
		return value != null && value.startsWith(PREFIX);
	}

	public String encrypt(String plaintext, String context) {
		if (plaintext == null) return null;
		try {
			byte[] iv = new byte[IV_BYTES];
			RANDOM.nextBytes(iv);
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
			cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
			byte[] sealed = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
			byte[] out = ByteBuffer.allocate(iv.length + sealed.length).put(iv).put(sealed).array();
			return PREFIX + Base64.getEncoder().encodeToString(out);
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("Gagal mengenkripsi data rahasia", e);
		}
	}

	/** Gagal (IllegalStateException) bila nilai bukan format terenkripsi, kuncinya salah, atau data diubah. */
	public String decrypt(String stored, String context) {
		if (stored == null) return null;
		if (!isEncrypted(stored)) {
			throw new IllegalStateException("Data rahasia (" + context + ") belum terenkripsi");
		}
		try {
			byte[] raw = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
			if (raw.length <= IV_BYTES) throw new GeneralSecurityException("Data terenkripsi terlalu pendek");
			Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
			cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, raw, 0, IV_BYTES));
			cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
			byte[] plain = cipher.doFinal(raw, IV_BYTES, raw.length - IV_BYTES);
			return new String(plain, StandardCharsets.UTF_8);
		} catch (GeneralSecurityException | IllegalArgumentException e) {
			throw new IllegalStateException("Gagal mendekripsi data rahasia (" + context + "): kunci salah atau data rusak", e);
		}
	}
}
