package id.pandawa.backend.dto.admin;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Form tambah / ubah pertandingan di panel admin. */
public record MatchRequest(
		@NotBlank(message = "Liga / grup wajib diisi") @Size(max = 50, message = "Maksimal 50 karakter") String division,
		@NotNull(message = "Tanggal wajib diisi") LocalDate matchDate,
		@NotNull(message = "Jam wajib diisi") LocalTime startTime,
		@NotBlank(message = "Lapangan wajib diisi") @Size(max = 50, message = "Maksimal 50 karakter") String court,
		@Size(max = 100, message = "Maksimal 100 karakter") String title,
		@NotBlank(message = "Pemain / tim pertama wajib diisi") @Size(max = 100, message = "Maksimal 100 karakter") String teamA,
		@NotBlank(message = "Pemain / tim kedua wajib diisi") @Size(max = 100, message = "Maksimal 100 karakter") String teamB,
		/** Maksimal 3 set; boleh kosong. */
		@Size(max = 3, message = "Maksimal 3 set") List<@Valid SetScore> sets,
		/** Jumlah kok; boleh kosong. */
		@Min(value = 0, message = "Minimal 0") @Max(value = 99, message = "Maksimal 99") Integer shuttles,
		/** 'A' / 'B' = tim yang walk out; kosong = main normal. */
		@Pattern(regexp = "^[AB]?$", message = "Pilihan walk out tidak valid") String walkover,
		/** Kategori dari kategori event, mis. "Ganda Putra"; kosong = tanpa kategori (event lama). */
		@Size(max = 50, message = "Maksimal 50 karakter") String category) {

	public record SetScore(
			@Min(value = 0, message = "Skor minimal 0") @Max(value = 99, message = "Skor maksimal 99") Integer a,
			@Min(value = 0, message = "Skor minimal 0") @Max(value = 99, message = "Skor maksimal 99") Integer b) {
	}
}
