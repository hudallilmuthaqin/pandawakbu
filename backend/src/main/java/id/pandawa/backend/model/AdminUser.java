package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Akun pengurus yang bisa masuk ke panel admin. */
@Entity
@Table(name = "admin_user")
@Getter
@Setter
@NoArgsConstructor
public class AdminUser {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, unique = true, length = 50)
	private String username;

	@Column(name = "full_name", nullable = false, length = 100)
	private String fullName;

	@Column(name = "password_hash", nullable = false, length = 100)
	private String passwordHash;

	/** Dinaikkan saat logout / ganti password: semua token lama langsung tidak berlaku. */
	@Column(name = "token_version", nullable = false)
	private int tokenVersion;

	/** Gerbang menu Audit terbuka untuk admin ini sampai waktu ini; null = terkunci. */
	@Column(name = "audit_unlocked_until")
	private java.time.Instant auditUnlockedUntil;

	/**
	 * Kunci TOTP kalau verifikasi 2 langkah aktif, terenkripsi AES-GCM (lihat SecretCipher); jangan dibaca langsung,
	 * pakai AdminAuthService. Wajib terisi untuk memakai panel admin (2FA wajib).
	 */
	@Column(name = "totp_secret", length = 255)
	private String totpSecret;

	/** Kunci TOTP yang sedang disiapkan (terenkripsi), belum dikonfirmasi dengan kode dari aplikasi authenticator. */
	@Column(name = "totp_pending_secret", length = 255)
	private String totpPendingSecret;

	/** Langkah waktu (30 detik) kode TOTP terakhir yang dipakai, agar kode yang sama tidak bisa dipakai ulang. */
	@Column(name = "totp_last_step")
	private Long totpLastStep;

	@Column(name = "last_login_at")
	private Instant lastLoginAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
		updatedAt = createdAt;
	}

	@PreUpdate
	void onUpdate() {
		updatedAt = Instant.now();
	}
}
