package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Catatan percobaan membuka gerbang menu Audit. */
@Entity
@Table(name = "audit_gate_log")
@Getter
@Setter
@NoArgsConstructor
public class AuditGateLog {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "admin_id")
	private Long adminId;

	@Column(name = "admin_name", nullable = false, length = 100)
	private String adminName;

	@Column(nullable = false)
	private boolean success;

	@Column(length = 64)
	private String ip;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}
}
