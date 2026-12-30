package id.pandawa.backend.dto;

import java.time.Instant;
import java.time.LocalDate;

import id.pandawa.backend.model.News;
import id.pandawa.backend.model.NewsStatus;

public record NewsResponse(
		Long id,
		String title,
		String summary,
		String imageUrl,
		LocalDate startDate,
		LocalDate endDate,
		NewsStatus status,
		Instant publishedAt) {

	public static NewsResponse from(News n, LocalDate today) {
		return new NewsResponse(n.getId(), n.getTitle(), n.getSummary(), n.getImageUrl(), n.getStartDate(),
				n.getEndDate(), NewsStatus.of(n.getStartDate(), n.getEndDate(), today), n.getPublishedAt());
	}
}
