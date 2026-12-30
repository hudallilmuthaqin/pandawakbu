package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Kehadiran satu member di satu sesi absensi. */
@Entity
@Table(name = "attendance")
@Getter
@Setter
@NoArgsConstructor
public class Attendance {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "session_id", nullable = false)
	private AttendanceSession session;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "member_id", nullable = false)
	private Member member;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private AttendanceMethod method;

	@Column(name = "attended_at", nullable = false)
	private Instant attendedAt;

	private Double latitude;

	private Double longitude;

	@Column(name = "distance_m")
	private Integer distanceM;

	@Column(name = "accuracy_m")
	private Integer accuracyM;

	@Column(name = "manual_reason", length = 50)
	private String manualReason;

	/** Catatan kehadiran (semua metode); nama kolom dari versi awal yang hanya untuk absen manual. */
	@Column(name = "manual_note", length = 255)
	private String manualNote;

	/** Jumlah kok yang digunakan member di sesi ini (diisi pengurus / admin). */
	@Column(nullable = false)
	private int shuttles;

	@Column(name = "recorded_by", length = 100)
	private String recordedBy;

	/** Sedang istirahat: tidak ikut dipilih / diacak untuk match latihan. */
	@Column(nullable = false)
	private boolean resting;
}
