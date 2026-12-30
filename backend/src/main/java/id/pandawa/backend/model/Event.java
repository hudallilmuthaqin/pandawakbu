package id.pandawa.backend.model;

import java.time.Instant;
import java.time.LocalDate;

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

@Entity
@Table(name = "event")
@Getter
@Setter
@NoArgsConstructor
public class Event {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 150)
	private String title;

	/** Contoh: Turnamen, Latihan, Coaching Clinic, Seleksi. */
	@Column(nullable = false, length = 50)
	private String category;

	@Column(name = "start_date", nullable = false)
	private LocalDate startDate;

	/** null = event terus berjalan sampai admin mengisi tanggal selesai. */
	@Column(name = "end_date")
	private LocalDate endDate;

	@Column(nullable = false, length = 150)
	private String location;

	private String description;

	/** Contoh: "Tunggal, Ganda, Campuran". */
	@Column(name = "competition_types", length = 150)
	private String competitionTypes;

	@Column(name = "image_url", length = 500)
	private String imageUrl;

	/** Jumlah lapangan: pilihan "Lapangan 1 ... N" di form pertandingan. */
	@Column(name = "court_count", nullable = false)
	private int courtCount = 1;

	/** Format skor: 3 = maksimal 3 set (set 3 hanya jika 1-1), 1 = satu set panjang. */
	@Column(name = "score_sets", nullable = false)
	private int scoreSets = 3;

	@Column(name = "registration_open", nullable = false)
	private boolean registrationOpen = true;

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
