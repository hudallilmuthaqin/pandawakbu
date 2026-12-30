package id.pandawa.backend.dto;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

import id.pandawa.backend.model.Event;

/**
 * Data event untuk frontend, termasuk info pendaftaran dari sudut pandang member yang sedang login.
 *
 * @param competitionOptions  pilihan "Kategori Pertandingan" di form pendaftaran
 * @param registrationAvailable pendaftaran dibuka dan event belum selesai
 * @param registrantCount     jumlah pendaftaran (semua kategori)
 * @param myCategories        kategori yang sudah didaftari member yang sedang login
 */
public record EventResponse(
		Long id,
		String title,
		String category,
		LocalDate startDate,
		LocalDate endDate,
		String location,
		String description,
		String competitionTypes,
		List<String> competitionOptions,
		String imageUrl,
		boolean registrationOpen,
		boolean registrationAvailable,
		long registrantCount,
		List<String> myCategories) {

	public static EventResponse from(Event e, LocalDate today, long registrantCount, List<String> myCategories) {
		return new EventResponse(e.getId(), e.getTitle(), e.getCategory(), e.getStartDate(), e.getEndDate(),
				e.getLocation(), e.getDescription(), e.getCompetitionTypes(), competitionOptions(e),
				e.getImageUrl(), e.isRegistrationOpen(), isRegistrationAvailable(e, today), registrantCount, myCategories);
	}

	/** "Tunggal, Ganda, Campuran" -> ["Tunggal", "Ganda", "Campuran"]. */
	public static List<String> competitionOptions(Event e) {
		if (e.getCompetitionTypes() == null || e.getCompetitionTypes().isBlank()) {
			return List.of("Umum");
		}
		return Arrays.stream(e.getCompetitionTypes().split(","))
				.map(String::trim)
				.filter(s -> !s.isEmpty())
				.toList();
	}

	public static boolean isRegistrationAvailable(Event e, LocalDate today) {
		return e.isRegistrationOpen() && (e.getEndDate() == null || !e.getEndDate().isBefore(today));
	}
}
