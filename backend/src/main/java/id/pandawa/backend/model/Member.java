package id.pandawa.backend.model;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "member")
@Getter
@Setter
@NoArgsConstructor
public class Member {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	/** Contoh: PDW02112026030993001. Dibuat sistem saat member disetujui pengurus. */
	@Column(name = "member_number", unique = true, length = 30)
	private String memberNumber;

	@Column(name = "full_name", nullable = false, length = 100)
	private String fullName;

	@Column
	private String address;

	@Column(length = 20)
	private String phone;

	@Column(name = "birth_date")
	private LocalDate birthDate;

	@Column(nullable = false, unique = true, length = 150)
	private String email;

	@Column(name = "password_hash", length = 100)
	private String passwordHash;

	@Column(name = "origin_region", length = 100)
	private String originRegion;

	@Enumerated(EnumType.STRING)
	@Column(length = 10)
	private Gender gender;

	@Column(name = "photo_url", length = 500)
	private String photoUrl;

	/** Ditetapkan admin; null selama pendaftaran belum diproses. */
	@Enumerated(EnumType.STRING)
	@Column(length = 20)
	private MemberCategory category;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private MemberStatus status = MemberStatus.PENDING;

	/** Pengaturan privasi: tampilkan email / No. HP di profil yang dilihat member lain. */
	@Column(name = "show_email", nullable = false)
	private boolean showEmail = true;

	@Column(name = "show_phone", nullable = false)
	private boolean showPhone = true;

	@Column(name = "show_birth_date", nullable = false)
	private boolean showBirthDate = true;

	/** Dinaikkan saat logout / password diganti: semua token lama langsung tidak berlaku. */
	@Column(name = "token_version", nullable = false)
	private int tokenVersion;

	@Column(name = "valid_until")
	private LocalDate validUntil;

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
