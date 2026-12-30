package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Pendaftaran seorang member pada satu kategori pertandingan di sebuah event. */
@Entity
@Table(name = "event_registration")
@Getter
@Setter
@NoArgsConstructor
public class EventRegistration {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "event_id")
	private Event event;

	/** null = peserta non-member (didaftarkan admin tanpa akun) */
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "member_id")
	private Member member;

	/** Salah satu pilihan dari Event.competitionTypes, mis. "Tunggal". */
	@Column(name = "competition_category", nullable = false, length = 50)
	private String competitionCategory;

	@Column(name = "full_name", nullable = false, length = 100)
	private String fullName;

	@Column(nullable = false, length = 20)
	private String phone;

	/** Asal klub / instansi. */
	@Column(length = 100)
	private String club;

	/** null untuk non-member tanpa email */
	@Column(length = 150)
	private String email;

	public boolean isGuest() {
		return member == null;
	}

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}
}
