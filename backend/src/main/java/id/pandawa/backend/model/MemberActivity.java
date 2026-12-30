package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu jejak aktivitas member untuk menu Audit. */
@Entity
@Table(name = "member_activity")
@Getter
@Setter
@NoArgsConstructor
public class MemberActivity {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "member_id", nullable = false)
	private Long memberId;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private ActivityCategory category;

	@Column(nullable = false, length = 150)
	private String title;

	@Column(length = 300)
	private String detail;

	/** true = percobaan gagal (mis. salah password). */
	@Column(nullable = false)
	private boolean failed;

	@Column(length = 64)
	private String ip;

	/** Ringkasan perangkat dari User-Agent, mis. "iPhone · Safari". */
	@Column(length = 120)
	private String device;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@PrePersist
	void onCreate() {
		if (createdAt == null) createdAt = Instant.now();
	}
}
