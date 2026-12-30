package id.pandawa.backend.model;

import java.util.List;

/** Kategori pertandingan baku yang bisa dibuka di sebuah event. */
public final class CompetitionCategories {

	public static final List<String> ALL = List.of("Ganda Putra", "Ganda Putri", "Ganda Campuran", "Tunggal Putra", "Tunggal Putri");

	private CompetitionCategories() {
	}

	/** Kategori ganda dimainkan berpasangan (2 pemain per tim). */
	public static boolean isDoubles(String category) {
		return category != null && category.startsWith("Ganda ");
	}
}
