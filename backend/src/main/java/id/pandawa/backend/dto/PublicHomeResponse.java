package id.pandawa.backend.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/**
 * Ringkasan untuk halaman sambutan sebelum login (story & jelajah). Hanya data yang memang untuk umum:
 * tanpa peserta, deskripsi lengkap, atau data member. Detail tetap wajib login.
 */
public record PublicHomeResponse(List<EventItem> events, List<NewsItem> news, List<TrainingItem> trainings) {

	public record EventItem(Long id, String title, String category, LocalDate startDate, LocalDate endDate,
			String location, String imageUrl, boolean registrationAvailable) {
	}

	public record NewsItem(Long id, String title, String summary, String imageUrl, Instant publishedAt) {
	}

	/** open = sesi sedang dibuka (absen berlangsung). */
	public record TrainingItem(Long id, String title, LocalDate sessionDate, LocalTime openTime, LocalTime closeTime,
			boolean open) {
	}
}
