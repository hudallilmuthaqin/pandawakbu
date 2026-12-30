package id.pandawa.backend.dto;

import id.pandawa.backend.model.SessionCategory;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import id.pandawa.backend.dto.TrainingMatchDtos.TodayMatches;
import id.pandawa.backend.model.Attendance;
import id.pandawa.backend.model.AttendanceMethod;
import id.pandawa.backend.model.AttendanceSession;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** DTO halaman "Absensi" di aplikasi member. */
public final class AttendanceDtos {

	private AttendanceDtos() {
	}

	public record MyAttendance(Instant attendedAt, AttendanceMethod method, Integer distance) {

		public static MyAttendance from(Attendance a) {
			return a == null ? null : new MyAttendance(a.getAttendedAt(), a.getMethod(), a.getDistanceM());
		}
	}

	/** Sesi yang sedang dibuka, beserta kehadiran member yang melihat (null = belum absen). */
	/**
	 * @param maleCount   peserta putra yang sudah absen (untuk meteran kuota drilling)
	 * @param femaleCount peserta putri yang sudah absen
	 */
	public record OpenSession(Long id, String title, LocalDate sessionDate, LocalTime openTime, LocalTime closeTime,
			Instant autoCloseAt, MyAttendance myAttendance, SessionCategory category, Integer quotaMale, Integer quotaFemale,
			long maleCount, long femaleCount) {

		public static OpenSession from(AttendanceSession s, Attendance mine, long maleCount, long femaleCount) {
			return new OpenSession(s.getId(), s.getTitle(), s.getSessionDate(), s.getOpenTime(), s.getCloseTime(),
					s.getAutoCloseAt(), MyAttendance.from(mine), s.getCategory(), s.getQuotaMale(), s.getQuotaFemale(), maleCount, femaleCount);
		}
	}

	public record HistoryItem(Long sessionId, String title, LocalDate sessionDate, boolean attended, Instant attendedAt,
			AttendanceMethod method, SessionCategory category) {
	}

	/**
	 * Isi halaman Absensi: sesi terbuka, ringkasan kehadiran (bulan ini & total), dan riwayat.
	 * locationSet = false berarti admin belum mengatur titik lokasi (absen belum bisa dipakai).
	 * latitude/longitude = titik lapangan; HP member menghitung jaraknya sendiri untuk memunculkan ajakan absen,
	 * jadi lokasi member baru dikirim saat ia menekan tombol Absen (dan tetap divalidasi server).
	 */
	public record Overview(List<OpenSession> openSessions, boolean locationSet, Double latitude, Double longitude, int radius, int maxAccuracy, int monthAttended,
			int monthSessions, long totalAttended, List<HistoryItem> history, TodayMatches todayMatches,
			/** Sesi latihan & drilling yang akan datang (sudah dipublish, belum dibuka); terdekat dulu. */
			List<UpcomingSession> upcomingSessions) {
	}

	/** Sesi yang akan datang di halaman Absensi member (hanya info, belum bisa absen). */
	/**
	 * registration = drilling berkuota (member mendaftar, tanpa absen); registrationOpen = masih bisa daftar / batal
	 * (sebelum jam buka); maleCount / femaleCount = pendaftar; myQuotaFull = kuota jenis kelamin member ini sudah penuh.
	 */
	public record UpcomingSession(Long id, String title, LocalDate sessionDate, LocalTime openTime, LocalTime closeTime,
			SessionCategory category, Integer quotaMale, Integer quotaFemale,
			boolean registration, boolean registrationOpen, boolean registered, long maleCount, long femaleCount, boolean myQuotaFull) {
	}

	public record CheckInRequest(
			@NotNull(message = "Lokasi tidak terbaca") @DecimalMin("-90") @DecimalMax("90") Double latitude,
			@NotNull(message = "Lokasi tidak terbaca") @DecimalMin("-180") @DecimalMax("180") Double longitude,
			@PositiveOrZero Double accuracy,
			/** Isi QR yang dipindai; kosong = absen lewat tombol. */
			@Size(max = 200) String qrToken) {
	}

	public record CheckInResult(Long sessionId, String sessionTitle, Instant attendedAt, AttendanceMethod method, Integer distance) {
	}
}
