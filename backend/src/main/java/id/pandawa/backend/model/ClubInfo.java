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

/** Info klub (menu Lainnya > Info); hanya ada satu baris dengan id = 1. */
@Entity
@Table(name = "club_info")
@Getter
@Setter
@NoArgsConstructor
public class ClubInfo {

	public static final short ID = 1;

	@Id
	private Short id;

	@Column(nullable = false, length = 100)
	private String name;

	@Column(length = 1000)
	private String about;

	/** null = pakai logo bawaan aplikasi. */
	@Column(name = "logo_url", length = 500)
	private String logoUrl;

	@Column(length = 30)
	private String whatsapp;

	@Column(length = 30)
	private String phone;

	@Column(length = 150)
	private String email;

	/** Username Instagram tanpa @. */
	@Column(length = 100)
	private String instagram;

	@Column(length = 500)
	private String address;

	@Column(name = "maps_url", length = 500)
	private String mapsUrl;

	/** Titik lokasi absensi (lapangan); null = belum diatur, absensi belum bisa dipakai. */
	@Column(name = "attendance_latitude")
	private Double attendanceLatitude;

	@Column(name = "attendance_longitude")
	private Double attendanceLongitude;

	/** Radius absensi dalam meter. */
	@Column(name = "attendance_radius", nullable = false)
	private int attendanceRadius = 10;

	/** Akurasi GPS terburuk (meter) yang masih diterima saat absen. */
	@Column(name = "attendance_max_accuracy", nullable = false)
	private int attendanceMaxAccuracy = 100;

	// ===== Match latihan (default) =====

	@Column(name = "training_courts", nullable = false)
	private int trainingCourts = 2;

	/** true = jumlah lapangan read-only untuk pengurus (hanya admin yang bisa mengubah). */
	@Column(name = "training_courts_locked", nullable = false)
	private boolean trainingCourtsLocked;

	/** Fitur "Bid" (tantangan traktiran) di pertandingan event aktif. */
	@Column(name = "bid_enabled", nullable = false)
	private boolean bidEnabled = true;

	@Enumerated(EnumType.STRING)
	@Column(name = "training_match_type", nullable = false, length = 10)
	private TrainingMatchType trainingMatchType = TrainingMatchType.DOUBLES;

	@Enumerated(EnumType.STRING)
	@Column(name = "training_gender_rule", nullable = false, length = 10)
	private TrainingGenderRule trainingGenderRule = TrainingGenderRule.ANY;

	@Enumerated(EnumType.STRING)
	@Column(name = "training_category_rule", nullable = false, length = 10)
	private TrainingCategoryRule trainingCategoryRule = TrainingCategoryRule.ANY;

	@Column(name = "training_prefer_least", nullable = false)
	private boolean trainingPreferLeast = true;

	@Column(name = "training_avoid_partner", nullable = false)
	private boolean trainingAvoidPartner = true;

	@Column(name = "training_avoid_opponent", nullable = false)
	private boolean trainingAvoidOpponent = false;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	@PreUpdate
	void touch() {
		updatedAt = Instant.now();
	}
}
