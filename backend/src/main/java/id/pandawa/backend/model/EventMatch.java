package id.pandawa.backend.model;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu pertandingan di jadwal sebuah event. */
@Entity
@Table(name = "event_match")
@Getter
@Setter
@NoArgsConstructor
public class EventMatch {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "event_id", nullable = false)
	private Event event;

	/** Contoh: "Liga A", "Liga B". */
	@Column(nullable = false, length = 50)
	private String division;

	/** Kategori pertandingan, mis. "Ganda Putra"; null = pertandingan lama tanpa kategori. */
	@Column(length = 50)
	private String category;

	@Column(name = "match_date", nullable = false)
	private LocalDate matchDate;

	@Column(name = "start_time", nullable = false)
	private LocalTime startTime;

	/** Contoh: "Lapangan 1". */
	@Column(nullable = false, length = 50)
	private String court;

	/** Opsional; kosong = "Pertandingan N" (urutan di divisinya). */
	@Column(length = 100)
	private String title;

	@Column(name = "team_a", nullable = false, length = 100)
	private String teamA;

	@Column(name = "team_b", nullable = false, length = 100)
	private String teamB;

	@Column(name = "set1_a")
	private Integer set1A;

	@Column(name = "set1_b")
	private Integer set1B;

	@Column(name = "set2_a")
	private Integer set2A;

	@Column(name = "set2_b")
	private Integer set2B;

	@Column(name = "set3_a")
	private Integer set3A;

	@Column(name = "set3_b")
	private Integer set3B;

	/** 'A' / 'B' = tim yang walk out (tidak hadir); null = main normal. */
	@JdbcTypeCode(SqlTypes.CHAR)
	@Column(length = 1)
	private String walkover;

	/** Jumlah kok yang dipakai; null = belum diisi. */
	private Integer shuttles;

	/** Kelompok jadwal & klasemen: "Ganda Putra · Liga A", atau hanya "Liga A" bila tanpa kategori. */
	public String groupLabel() {
		return category == null ? division.trim() : category + " · " + division.trim();
	}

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
