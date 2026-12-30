package id.pandawa.backend.dto;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

import id.pandawa.backend.model.EventMatch;
import id.pandawa.backend.model.MatchStatus;

/** Satu pertandingan di halaman "Jadwal Pertandingan" (juga dipakai panel admin). */
public record MatchResponse(
		Long id,
		String division,
		/** Kategori, mis. "Ganda Putra"; null = tanpa kategori. */
		String category,
		/** Urutan pertandingan di divisinya (1, 2, 3, ...). */
		int number,
		/** Judul dari admin, atau null (frontend menampilkan "Pertandingan {number}"). */
		String title,
		LocalDate matchDate,
		/** "HH:mm" (WIB). */
		String startTime,
		String court,
		String teamA,
		String teamB,
		/** Selalu 3 set; skor yang belum diisi bernilai null. */
		List<SetScore> sets,
		/** Jumlah kok; null = belum diisi admin. */
		Integer shuttles,
		/** 'A' / 'B' = tim yang walk out; null = main normal. */
		String walkover,
		MatchStatus status,
		/** Format skor event: 1 = satu skor panjang, 3 = best of 3 (kolom set yang ditampilkan). */
		int scoreSets) {

	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	public record SetScore(Integer a, Integer b) {
	}

	public static MatchResponse from(EventMatch m, int number, LocalDate today, int scoreSets) {
		MatchStatus status = m.getMatchDate().isAfter(today) ? MatchStatus.SOON
				: m.getMatchDate().isEqual(today) ? MatchStatus.ON_GOING : MatchStatus.DONE;
		return new MatchResponse(m.getId(), m.getDivision(), m.getCategory(), number, m.getTitle(), m.getMatchDate(),
				TIME.format(m.getStartTime()), m.getCourt(), m.getTeamA(), m.getTeamB(),
				List.of(new SetScore(m.getSet1A(), m.getSet1B()), new SetScore(m.getSet2A(), m.getSet2B()),
						new SetScore(m.getSet3A(), m.getSet3B())),
				m.getShuttles(), m.getWalkover(), status, scoreSets);
	}
}
