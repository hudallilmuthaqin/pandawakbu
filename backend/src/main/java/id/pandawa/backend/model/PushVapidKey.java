package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Pasangan kunci VAPID server (satu baris, id = 1), dibuat otomatis saat pertama dibutuhkan bila env
 * VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY tidak diisi. Kunci privat disimpan terenkripsi.
 */
@Entity
@Table(name = "push_vapid_key")
@Getter
@Setter
@NoArgsConstructor
public class PushVapidKey {

	@Id
	private Short id;

	@Column(name = "public_key", nullable = false, length = 200)
	private String publicKey;

	/** Skalar privat P-256 (base64url), terenkripsi AES-GCM (lihat SecretCipher). */
	@Column(name = "private_key", nullable = false, length = 255)
	private String privateKey;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}
}
