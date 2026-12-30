package id.pandawa.backend.model;

import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Arrays;
import java.util.List;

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

/** Jadwal latihan otomatis: sesi absensi dibuat & dibuka sendiri pada hari dan jam tertentu. */
@Entity
@Table(name = "training_schedule")
@Getter
@Setter
@NoArgsConstructor
public class TrainingSchedule {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 150)
	private String title;

	/** Hari ISO dipisah koma: 1 = Senin ... 7 = Minggu. */
	@Column(nullable = false, length = 20)
	private String days;

	/** Jam sesi dibuat & tampil di aplikasi ("Belum dibuka"); null = sejak 00:00. */
	@Column(name = "publish_time")
	private LocalTime publishTime;

	@Column(name = "open_time", nullable = false)
	private LocalTime openTime;

	/** null = ditutup otomatis pukul 23:59. */
	@Column(name = "close_time")
	private LocalTime closeTime;

	@Column(nullable = false)
	private boolean active = true;

	/** Kategori sesi: LATIHAN atau DRILLING. */
	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private SessionCategory category = SessionCategory.LATIHAN;

	/** Kuota drilling putra (absen lewat aplikasi); null = tanpa batas. */
	@Column(name = "quota_male")
	private Integer quotaMale;

	/** Kuota drilling putri (absen lewat aplikasi); null = tanpa batas. */
	@Column(name = "quota_female")
	private Integer quotaFemale;


	/** Tanggal terakhir jadwal ini diproses (sesi hanya dibuat sekali per hari). */
	@Column(name = "last_generated_on")
	private LocalDate lastGeneratedOn;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public List<Integer> dayList() {
		return Arrays.stream(days.split(",")).map(String::trim).filter(s -> !s.isEmpty()).map(Integer::valueOf).sorted().toList();
	}

	public boolean runsOn(LocalDate date) {
		return dayList().contains(date.getDayOfWeek().getValue());
	}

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
