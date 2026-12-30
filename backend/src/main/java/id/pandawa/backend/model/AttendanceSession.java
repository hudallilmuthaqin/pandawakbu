package id.pandawa.backend.model;

import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu sesi absensi latihan (terpisah dari event). */
@Entity
@Table(name = "attendance_session")
@Getter
@Setter
@NoArgsConstructor
public class AttendanceSession {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 150)
	private String title;

	@Column(name = "session_date", nullable = false)
	private LocalDate sessionDate;

	@Column(name = "open_time", nullable = false)
	private LocalTime openTime;

	/** null = ditutup manual oleh admin (paling lambat 23:59 di hari sesi). */
	@Column(name = "close_time")
	private LocalTime closeTime;

	@Column(name = "open_at", nullable = false)
	private Instant openAt;

	@Column(name = "auto_close_at", nullable = false)
	private Instant autoCloseAt;

	@Column(name = "opened_at")
	private Instant openedAt;

	@Column(name = "closed_at")
	private Instant closedAt;

	/** Diakhiri permanen lewat "Akhiri Sesi"; null = belum. */
	@Column(name = "ended_at")
	private Instant endedAt;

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

	/** Mulai tampil di jadwal latihan aplikasi member; null = langsung tampil. */
	@Column(name = "publish_at")
	private Instant publishAt;

	/** Kuota untuk jenis kelamin ini (null = tanpa batas). */
	public Integer quotaFor(Gender gender) {
		return gender == Gender.LAKI_LAKI ? quotaMale : quotaFemale;
	}

	/** Drilling dengan kuota: jenis kelamin member wajib diketahui untuk absen. */
	public boolean hasQuota() {
		return category == SessionCategory.DRILLING && (quotaMale != null || quotaFemale != null);
	}

	/** Kunci untuk menandatangani token QR yang berganti tiap 30 detik. */
	/** Jumlah lapangan yang dipakai untuk match latihan di sesi ini. */
	@Column(nullable = false)
	private int courts = 2;

	/** Nama pembuat sesi; null = data lama (dianggap admin). */
	@Column(name = "created_by", length = 150)
	private String createdBy;

	/** true = dibuat member berstatus pengurus dari aplikasi member. */
	@Column(name = "created_by_pengurus", nullable = false)
	private boolean createdByPengurus;

	/** Sesi hari sebelumnya yang dilanjutkan otomatis ke sesi ini (lewat tengah malam); null = sesi biasa. */
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "continued_from_id")
	private AttendanceSession continuedFrom;

	@Column(name = "qr_secret", nullable = false, length = 64)
	private String qrSecret;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	public AttendanceSessionStatus status() {
		if (endedAt != null) return AttendanceSessionStatus.ENDED;
		if (closedAt != null) return AttendanceSessionStatus.CLOSED;
		return openedAt != null ? AttendanceSessionStatus.OPEN : AttendanceSessionStatus.SCHEDULED;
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
