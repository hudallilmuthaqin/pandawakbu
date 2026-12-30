package id.pandawa.backend.dto.admin;

import id.pandawa.backend.model.SessionCategory;
import id.pandawa.backend.model.TrainingSchedule;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

import id.pandawa.backend.model.Attendance;
import id.pandawa.backend.model.AttendanceMethod;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** DTO panel admin menu "Absensi". */
public final class AdminAttendanceDtos {

	private AdminAttendanceDtos() {
	}

	// ===== Pengaturan lokasi =====

	public record Settings(Double latitude, Double longitude, int radius, int maxAccuracy) {

		public static Settings from(ClubInfo c) {
			return new Settings(c.getAttendanceLatitude(), c.getAttendanceLongitude(), c.getAttendanceRadius(), c.getAttendanceMaxAccuracy());
		}
	}

	public record SettingsRequest(
			@NotNull(message = "Latitude wajib diisi") @DecimalMin(value = "-90", message = "Latitude -90 s.d. 90") @DecimalMax(value = "90", message = "Latitude -90 s.d. 90") Double latitude,
			@NotNull(message = "Longitude wajib diisi") @DecimalMin(value = "-180", message = "Longitude -180 s.d. 180") @DecimalMax(value = "180", message = "Longitude -180 s.d. 180") Double longitude,
			@Min(value = 1, message = "Radius minimal 1 meter") @Max(value = 5000, message = "Radius maksimal 5000 meter") int radius,
			/** null = tidak diubah */
			@Min(value = 10, message = "Batas akurasi minimal 10 meter") @Max(value = 500, message = "Batas akurasi maksimal 500 meter") Integer maxAccuracy) {
	}

	// ===== Sesi =====

	/** Jadwal latihan otomatis. days: 1 = Senin ... 7 = Minggu. closeTime null = tutup 23:59. */
	public record ScheduleRequest(
			@NotBlank(message = "Judul sesi wajib diisi") @Size(max = 150, message = "Judul maksimal 150 karakter") String title,
			@NotEmpty(message = "Pilih minimal satu hari") List<@NotNull @Min(value = 1, message = "Hari tidak valid") @Max(value = 7, message = "Hari tidak valid") Integer> days,
			/** Jam sesi dibuat & tampil; null = sejak 00:00. Tidak boleh setelah jam buka. */
			LocalTime publishTime,
			@NotNull(message = "Jam buka wajib diisi") LocalTime openTime,
			LocalTime closeTime,
			boolean active,
			/** null = LATIHAN */ SessionCategory category,
			@Min(value = 1, message = "Kuota minimal 1") @Max(value = 99, message = "Kuota maksimal 99") Integer quotaMale,
			@Min(value = 1, message = "Kuota minimal 1") @Max(value = 99, message = "Kuota maksimal 99") Integer quotaFemale) {
	}

	public record ScheduleResponse(Long id, String title, List<Integer> days, LocalTime publishTime, LocalTime openTime, LocalTime closeTime,
			boolean active, LocalDate lastGeneratedOn, SessionCategory category, Integer quotaMale, Integer quotaFemale) {

		public static ScheduleResponse from(TrainingSchedule s) {
			return new ScheduleResponse(s.getId(), s.getTitle(), s.dayList(), s.getPublishTime(), s.getOpenTime(), s.getCloseTime(), s.isActive(),
					s.getLastGeneratedOn(), s.getCategory(), s.getQuotaMale(), s.getQuotaFemale());
		}
	}

	public record SessionRequest(
			@NotBlank(message = "Judul sesi wajib diisi") @Size(max = 150, message = "Judul maksimal 150 karakter") String title,
			@NotNull(message = "Tanggal wajib diisi") LocalDate sessionDate,
			@NotNull(message = "Jam buka wajib diisi") LocalTime openTime,
			/** null = tanpa jam tutup (ditutup admin, paling lambat 23:59). */
			LocalTime closeTime,
			/** null = LATIHAN */ SessionCategory category,
			/** Kuota drilling; null = tanpa batas. Diabaikan untuk LATIHAN. */
			@Min(value = 1, message = "Kuota minimal 1") @Max(value = 99, message = "Kuota maksimal 99") Integer quotaMale,
			@Min(value = 1, message = "Kuota minimal 1") @Max(value = 99, message = "Kuota maksimal 99") Integer quotaFemale,
			/** Tanggal & jam (WIB) sesi mulai tampil di aplikasi member; null = langsung tampil. */
			LocalDateTime publishAt) {
	}

	public record SessionRow(Long id, String title, LocalDate sessionDate, LocalTime openTime, LocalTime closeTime,
			AttendanceSessionStatus status, Instant openedAt, Instant closedAt, Instant autoCloseAt, long attendeeCount, int courts,
			String createdBy, boolean createdByPengurus, Instant createdAt,
			/** Tanggal sesi asal bila sesi ini lanjutan lewat tengah malam. */
			LocalDate continuedFromDate,
			/** Tanggal sesi lanjutannya bila sesi ini berlanjut lewat tengah malam. */
			LocalDate continuedToDate,
			SessionCategory category, Integer quotaMale, Integer quotaFemale,
			/** WIB; null = langsung tampil */ LocalDateTime publishAt) {

		public static SessionRow from(AttendanceSession s, long attendeeCount, LocalDate continuedToDate) {
			return new SessionRow(s.getId(), s.getTitle(), s.getSessionDate(), s.getOpenTime(), s.getCloseTime(), s.status(),
					s.getOpenedAt(), s.getClosedAt(), s.getAutoCloseAt(), attendeeCount, s.getCourts(),
					s.getCreatedBy(), s.isCreatedByPengurus(), s.getCreatedAt(),
					s.getContinuedFrom() == null ? null : s.getContinuedFrom().getSessionDate(), continuedToDate,
					s.getCategory(), s.getQuotaMale(), s.getQuotaFemale(),
					s.getPublishAt() == null ? null : LocalDateTime.ofInstant(s.getPublishAt(), ZoneId.of("Asia/Jakarta")));
		}
	}

	public record AttendeeRow(Long id, Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category,
			Instant attendedAt, AttendanceMethod method, Integer distance, Integer accuracy, String manualReason, String manualNote,
			String recordedBy, int shuttles, int matchShuttles) {

		/**
		 * shuttles = kok tambahan yang dicatat di "Detail Absensi";
		 * matchShuttles = kok dari match selesai yang diikuti member di sesi ini. Total kok member = keduanya.
		 */
		public static AttendeeRow from(Attendance a, int matchShuttles) {
			Member m = a.getMember();
			return new AttendeeRow(a.getId(), m.getId(), m.getFullName(), m.getMemberNumber(), m.getPhotoUrl(), m.getCategory(),
					a.getAttendedAt(), a.getMethod(), a.getDistanceM(), a.getAccuracyM(), a.getManualReason(), a.getManualNote(),
					a.getRecordedBy(), a.getShuttles(), matchShuttles);
		}
	}

	public record SessionDetail(SessionRow session, List<AttendeeRow> attendees) {
	}

	/** Token QR periode ini; expiresIn = detik sampai QR berganti. */
	public record QrResponse(String token, int expiresIn, int period) {
	}

	// ===== Absen manual =====

	public record Candidate(Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category) {

		public static Candidate from(Member m) {
			return new Candidate(m.getId(), m.getFullName(), m.getMemberNumber(), m.getPhotoUrl(), m.getCategory());
		}
	}

	public record ManualRequest(
			@NotEmpty(message = "Pilih minimal satu member") @Size(max = 500) List<Long> memberIds,
			@NotBlank(message = "Pilih alasan") @Size(max = 50) String reason,
			@Size(max = 255, message = "Catatan maksimal 255 karakter") String note,
			/** Jam hadir (WIB) di tanggal sesi; null = sekarang. */
			LocalTime time) {
	}

	/** Ubah "Detail Absensi" satu member: jumlah kok & catatan. */
	public record AttendanceUpdateRequest(
			@Min(value = 0, message = "Kok minimal 0") @Max(value = 99, message = "Kok maksimal 99") int shuttles,
			@Size(max = 255, message = "Catatan maksimal 255 karakter") String note) {
	}

	// ===== Rekap =====

	public record RecapRow(Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category,
			int attended, int eligible, int absent, int percent, LocalDate lastAttended) {
	}

	public record Recap(LocalDate from, LocalDate to, int totalSessions, int averagePerSession, int averagePercent,
			List<RecapRow> rows) {
	}

	public record MemberRecapItem(Long sessionId, String title, LocalDate sessionDate, boolean attended, Instant attendedAt,
			AttendanceMethod method, String manualReason) {
	}

	public record MemberRecap(RecapRow summary, int viaQr, int viaButton, int viaManual, List<MemberRecapItem> history) {
	}
}
