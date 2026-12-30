package id.pandawa.backend.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRow;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** DTO menu "Match" untuk member berstatus pengurus. */
public final class PengurusDtos {

	private PengurusDtos() {
	}

	/** Sesi hari ini (bisa dikelola) dan riwayat sesi sebelumnya (hanya dilihat). */
	/** defaultCourts & courtsLocked: untuk form "Buat sesi" (jumlah lapangan read-only bila dikunci admin). */
	/** pendingSessions = sesi kemarin yang belum diakhiri (catat manual yang datang setelah 00:00). */
	public record Overview(LocalDate today, List<SessionRow> todaySessions, List<SessionRow> pendingSessions, List<SessionRow> history,
			int defaultCourts, boolean courtsLocked,
			/** Sesi tanggal berikutnya (latihan & drilling), hanya dilihat; terdekat dulu. */
			List<SessionRow> upcomingSessions) {
	}

	/** Tanggal tidak dikirim: selalu hari ini (WIB). */
	public record SessionRequest(
			@NotBlank(message = "Judul sesi wajib diisi") @Size(max = 150, message = "Judul maksimal 150 karakter") String title,
			@NotNull(message = "Jam buka wajib diisi") LocalTime openTime,
			LocalTime closeTime,
			@Min(value = 1, message = "Minimal 1 lapangan") @Max(value = 20, message = "Maksimal 20 lapangan") int courts) {
	}
}
