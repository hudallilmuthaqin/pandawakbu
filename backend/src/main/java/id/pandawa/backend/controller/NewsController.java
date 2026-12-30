package id.pandawa.backend.controller;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.SortDefault;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.NewsDetailResponse;
import id.pandawa.backend.dto.NewsResponse;
import id.pandawa.backend.model.NewsStatus;
import id.pandawa.backend.service.NewsService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/news")
@RequiredArgsConstructor
public class NewsController {

	private final NewsService newsService;

	/**
	 * "Informasi Terbaru": yang terakhir dibuat / diubah admin di atas, bisa difilter status
	 * (ON_GOING / COMING_SOON / FINISHED).
	 */
	@GetMapping
	public Page<NewsResponse> list(
			@RequestParam(required = false) NewsStatus status,
			@PageableDefault(size = 10) @SortDefault.SortDefaults({
					@SortDefault(sort = "updatedAt", direction = Sort.Direction.DESC),
					@SortDefault(sort = "id", direction = Sort.Direction.DESC) }) Pageable pageable) {
		return newsService.findLatest(status, pageable);
	}

	/** Halaman "Detail Informasi". */
	@GetMapping("/{id}")
	public NewsDetailResponse detail(@PathVariable Long id) {
		return newsService.findById(id);
	}
}
