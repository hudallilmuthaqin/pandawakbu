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

/** Pasangan kunci VAPID server (satu baris, id = 1), dibuat otomatis saat pertama dibutuhkan. */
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

	@Column(name = "private_key", nullable = false, length = 100)
	private String privateKey;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}
}
