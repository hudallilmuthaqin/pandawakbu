package id.pandawa.backend.dto;

import java.time.Instant;
import java.time.LocalDate;

import id.pandawa.backend.model.News;
import id.pandawa.backend.model.NewsStatus;

/** Halaman "Detail Informasi": seperti NewsResponse ditambah isi lengkap. */
public record NewsDetailResponse(
		Long id,
		String title,
		String summary,
		String content,
		String imageUrl,
		LocalDate startDate,
		LocalDate endDate,
		NewsStatus status,
		Instant publishedAt) {

	public static NewsDetailResponse from(News n, LocalDate today) {
		return new NewsDetailResponse(n.getId(), n.getTitle(), n.getSummary(), n.getContent(), n.getImageUrl(),
				n.getStartDate(), n.getEndDate(), NewsStatus.of(n.getStartDate(), n.getEndDate(), today), n.getPublishedAt());
	}
}
