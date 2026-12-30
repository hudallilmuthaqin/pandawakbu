package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Isi pop-up Syarat & Ketentuan; satu baris per jenis (keanggotaan / peserta event). */
@Entity
@Table(name = "terms")
@Getter
@Setter
@NoArgsConstructor
public class Terms {

	@Id
	@Enumerated(EnumType.STRING)
	@Column(length = 20)
	private TermsKind kind;

	/** Baris kedua judul, di bawah "Syarat & Ketentuan". */
	@Column(nullable = false, length = 100)
	private String subtitle;

	@Column(nullable = false, columnDefinition = "TEXT")
	private String intro;

	/** Poin-poin ketentuan, satu poin per baris. */
	@Column(nullable = false, columnDefinition = "TEXT")
	private String items;

	@Column(name = "agree_text", nullable = false, length = 300)
	private String agreeText;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	@PreUpdate
	void touch() {
		updatedAt = Instant.now();
	}
}
