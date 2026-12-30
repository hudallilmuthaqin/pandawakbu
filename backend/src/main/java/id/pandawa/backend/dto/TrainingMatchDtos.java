package id.pandawa.backend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.TrainingCategoryRule;
import id.pandawa.backend.model.TrainingGenderRule;
import id.pandawa.backend.model.TrainingMatchStatus;
import id.pandawa.backend.model.TrainingMatchType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** DTO match latihan (panel admin & aplikasi member). */
public final class TrainingMatchDtos {

	private TrainingMatchDtos() {
	}

	/** Keadaan pemain di sesi: menunggu, antre, sedang main, atau istirahat. */
	public enum PlayerState {
		WAITING, QUEUED, PLAYING, RESTING
	}

	// ===== Pengaturan =====

	public record MatchSettings(int courts, boolean courtsLocked, TrainingMatchType type, TrainingGenderRule genderRule,
			TrainingCategoryRule categoryRule, boolean preferLeast, boolean avoidPartner, boolean avoidOpponent) {

		public static MatchSettings from(ClubInfo c) {
			return new MatchSettings(c.getTrainingCourts(), c.isTrainingCourtsLocked(), c.getTrainingMatchType(), c.getTrainingGenderRule(),
					c.getTrainingCategoryRule(), c.isTrainingPreferLeast(), c.isTrainingAvoidPartner(), c.isTrainingAvoidOpponent());
		}
	}

	public record MatchSettingsRequest(
			@Min(value = 1, message = "Minimal 1 lapangan") @Max(value = 20, message = "Maksimal 20 lapangan") int courts,
			boolean courtsLocked,
			@NotNull(message = "Pilih jenis match") TrainingMatchType type,
			@NotNull(message = "Pilih aturan gender") TrainingGenderRule genderRule,
			@NotNull(message = "Pilih aturan kategori") TrainingCategoryRule categoryRule,
			boolean preferLeast, boolean avoidPartner, boolean avoidOpponent) {
	}

	// ===== Papan match (admin) =====

	public record PlayerRef(Long memberId, String fullName, String photoUrl, Gender gender, MemberCategory category) {
	}

	public record MatchView(Long id, int court, TrainingMatchType type, TrainingMatchStatus status, List<PlayerRef> teamA,
			List<PlayerRef> teamB, Integer scoreA, Integer scoreB, int shuttles, Instant startedAt, Instant finishedAt,
			String createdBy, boolean createdByPengurus) {
	}

	public record CourtView(int court, MatchView playing, List<MatchView> queue) {
	}

	/** played = jumlah match yang sudah/sedang dimainkan di sesi ini; shuttles = kok dari match yang sudah selesai. */
	public record PoolPlayer(Long memberId, String fullName, String photoUrl, Gender gender, MemberCategory category,
			Instant attendedAt, int played, int shuttles, PlayerState state) {
	}

	public record Board(Long sessionId, String title, LocalDate sessionDate, AttendanceSessionStatus status, int courts,
			int present, int matchesDone, int shuttles, TrainingMatchType defaultType, List<CourtView> courtViews,
			List<PoolPlayer> players, List<MatchView> history, String createdBy, boolean createdByPengurus,
			/** true = jumlah lapangan read-only untuk pengurus. */
			boolean courtsLocked) {
	}

	public record MatchRequest(
			@Min(value = 1, message = "Pilih lapangan") @Max(20) int court,
			@NotNull(message = "Pilih jenis match") TrainingMatchType type,
			@NotNull @Size(min = 1, max = 2) List<Long> teamA,
			@NotNull @Size(min = 1, max = 2) List<Long> teamB) {
	}

	/** Isi otomatis slot kosong; teamA/teamB berisi pemain yang sudah dipilih admin (boleh kosong). */
	public record SuggestRequest(
			@NotNull(message = "Pilih jenis match") TrainingMatchType type,
			@Size(max = 2) List<Long> teamA,
			@Size(max = 2) List<Long> teamB,
			/** Match yang sedang diubah (pemainnya dianggap tersedia). */
			Long matchId) {
	}

	public record Suggestion(List<Long> teamA, List<Long> teamB) {
	}

	public record ResultRequest(
			@Min(value = 0, message = "Skor 0–99") @Max(value = 99, message = "Skor 0–99") Integer scoreA,
			@Min(value = 0, message = "Skor 0–99") @Max(value = 99, message = "Skor 0–99") Integer scoreB,
			@Min(value = 1, message = "Kok minimal 1") @Max(value = 99, message = "Kok maksimal 99") int shuttles) {
	}

	public record ShuttleRequest(@Min(0) @Max(99) int shuttles) {
	}

	public record CourtsRequest(@Min(value = 1, message = "Minimal 1 lapangan") @Max(value = 20, message = "Maksimal 20 lapangan") int courts) {
	}

	public record RestRequest(boolean resting) {
	}

	public record RoundResult(int created, Board board) {
	}

	// ===== Rekap kok (admin) =====

	/** shuttles = matchShuttles (kok dari match yang diikuti) + attendanceShuttles (kok yang diisi di "Detail Absensi"). */
	public record ShuttleMemberRow(Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category,
			int matches, int sessions, int matchShuttles, int attendanceShuttles, int shuttles) {
	}

	public record ShuttleSessionRow(Long sessionId, String title, LocalDate sessionDate, int matches, int matchShuttles,
			int attendanceShuttles, int shuttles) {
	}

	/**
	 * shuttlesUsed = kok fisik dari match + kok dari "Detail Absensi"; averagePerMatch hanya dari kok match.
	 * Kok per member = kok setiap match yang diikutinya + kok absensinya.
	 */
	public record ShuttleRecap(LocalDate from, LocalDate to, int shuttlesUsed, int matchShuttles, int attendanceShuttles, int matches,
			double averagePerMatch, List<ShuttleMemberRow> rows, List<ShuttleSessionRow> sessions) {
	}

	// ===== Member (hanya data miliknya) =====

	public record TeamMember(Long memberId, String fullName, boolean me) {
	}

	/**
	 * Match milik member. queuePosition: urutan di antrean lapangannya (1 = berikutnya), hanya untuk QUEUED.
	 * result: WIN / LOSE, null bila skor tidak diisi.
	 */
	public record MyMatch(Long id, int court, TrainingMatchType type, TrainingMatchStatus status, List<TeamMember> myTeam,
			List<TeamMember> opponents, Integer myScore, Integer opponentScore, String result, int shuttles, Integer queuePosition,
			Instant startedAt, Instant finishedAt) {
	}

	public record TodayMatches(Long sessionId, String title, LocalDate sessionDate, PlayerState state, MyMatch current, int played, int wins,
			int shuttles, List<MyMatch> matches) {
	}

	public record HistorySession(Long sessionId, String title, LocalDate sessionDate, int played, int wins, int shuttles,
			List<MyMatch> matches) {
	}

	public record MatchHistory(LocalDate from, LocalDate to, int played, int wins, int shuttles, List<HistorySession> sessions) {
	}
}
