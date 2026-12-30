package id.pandawa.backend.service;

import java.time.LocalDate;
import java.time.ZoneId;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.NewsDetailResponse;
import id.pandawa.backend.dto.NewsResponse;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.NewsStatus;
import id.pandawa.backend.repository.NewsRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class NewsService {

	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	private final NewsRepository newsRepository;

	/** status null = semua informasi. */
	public Page<NewsResponse> findLatest(NewsStatus status, Pageable pageable) {
		LocalDate today = LocalDate.now(JAKARTA);
		return newsRepository.search(status == null ? null : status.name(), today, pageable)
				.map(n -> NewsResponse.from(n, today));
	}

	public NewsDetailResponse findById(Long id) {
		LocalDate today = LocalDate.now(JAKARTA);
		return newsRepository.findById(id)
				.map(n -> NewsDetailResponse.from(n, today))
				.orElseThrow(() -> new ResourceNotFoundException("Informasi tidak ditemukan"));
	}
}
