package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Dua jawaban gerbang menu Audit, disimpan sebagai hash bcrypt. Selalu satu baris (id = 1). */
@Entity
@Table(name = "audit_settings")
@Getter
@Setter
@NoArgsConstructor
public class AuditSettings {

	@Id
	private Short id;

	@Column(name = "answer1_hash", nullable = false, length = 100)
	private String answer1Hash;

	@Column(name = "answer2_hash", nullable = false, length = 100)
	private String answer2Hash;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;
}
