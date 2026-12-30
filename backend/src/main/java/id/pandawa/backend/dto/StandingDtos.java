package id.pandawa.backend.dto;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Klasemen liga sebuah event. */
public final class StandingDtos {

	private StandingDtos() {
	}

	/** Aturan klasemen (form admin & keterangan di aplikasi member). */
	public record Rules(
			boolean enabled,
			@Min(value = 0, message = "Minimal 0") @Max(value = 20, message = "Maksimal 20") int pointsWin,
			@Min(value = 0, message = "Minimal 0") @Max(value = 20, message = "Maksimal 20") int pointsLoss,
			@Min(value = 0, message = "Minimal 0") @Max(value = 20, message = "Maksimal 20") int pointsRubber,
			@Min(value = 0, message = "Minimal 0") @Max(value = 20, message = "Maksimal 20") int pointsWalkout,
			@NotNull(message = "Urutan penentu wajib diisi") @Size(max = 4, message = "Maksimal 4 penentu") List<String> tiebreakers,
			@Min(value = 0, message = "Minimal 0") @Max(value = 32, message = "Maksimal 32") int qualifyCount) {
	}

	/** Hasil satu match dari sudut pandang sebuah pasangan. */
	public record TeamMatch(Long matchId, LocalDate matchDate, String opponent, boolean won, boolean walkover, String score) {
	}

	public record Row(
			int rank,
			String team,
			List<String> players,
			int played,
			int won,
			int lost,
			int setsWon,
			int setsLost,
			int pointsFor,
			int pointsAgainst,
			int points,
			boolean qualified,
			List<TeamMatch> matches) {
	}

	/** Match yang belum masuk hitungan (skor belum lengkap / seri). */
	public record Pending(Long matchId, LocalDate matchDate, String startTime, String teamA, String teamB) {
	}

	/**
	 * @param division label kelompok, mis. "Ganda Putra · Liga A" (dipakai sebagai tab di aplikasi member)
	 * @param category kategori, null = tanpa kategori
	 * @param name     nama liga / grup saja, mis. "Liga A"
	 */
	public record Division(String division, String category, String name, List<Row> rows, List<Pending> pending) {
	}

	public record Standings(Rules rules, int totalMatches, int countedMatches, List<Division> divisions) {
	}
}
