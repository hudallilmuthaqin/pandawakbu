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

/** Item "Informasi Terbaru" di beranda. */
@Entity
@Table(name = "news")
@Getter
@Setter
@NoArgsConstructor
public class News {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 200)
	private String title;

	@Column(length = 500)
	private String summary;

	private String content;

	@Column(name = "image_url", length = 500)
	private String imageUrl;

	/** Periode berlaku informasi; menentukan status Coming Soon / On-Going / Selesai. */
	@Column(name = "start_date", nullable = false)
	private LocalDate startDate;

	/** null = berlaku terus sejak startDate (tidak pernah Selesai). */
	@Column(name = "end_date")
	private LocalDate endDate;

	@Column(name = "published_at", nullable = false)
	private Instant publishedAt;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
		updatedAt = createdAt;
		if (publishedAt == null) {
			publishedAt = createdAt;
		}
	}

	@PreUpdate
	void onUpdate() {
		updatedAt = Instant.now();
	}
}
