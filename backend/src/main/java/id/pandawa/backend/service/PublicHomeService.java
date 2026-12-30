package id.pandawa.backend.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.dto.PublicHomeResponse;
import id.pandawa.backend.dto.PublicHomeResponse.EventItem;
import id.pandawa.backend.dto.PublicHomeResponse.NewsItem;
import id.pandawa.backend.dto.PublicHomeResponse.TrainingItem;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.NewsRepository;
import lombok.RequiredArgsConstructor;

/** Halaman sambutan sebelum login: event terdekat, informasi terbaru, dan jadwal latihan berikutnya. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PublicHomeService {

	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");
	private static final int LIMIT = 6;

	private final EventService eventService;
	private final NewsRepository newsRepository;
	private final AttendanceSessionRepository sessionRepository;

	public PublicHomeResponse home() {
		LocalDate today = LocalDate.now(JAKARTA);
		List<EventItem> events = eventService.findUpcoming(LIMIT, null).stream().map(PublicHomeService::eventItem).toList();
		List<NewsItem> news = newsRepository.search(null, today, PageRequest.of(0, LIMIT, Sort.by(Sort.Direction.DESC, "updatedAt", "id")))
				.map(n -> new NewsItem(n.getId(), n.getTitle(), n.getSummary(), n.getImageUrl(), n.getPublishedAt()))
				.getContent();
		List<TrainingItem> trainings = sessionRepository.findUpcoming(today, java.time.Instant.now(), PageRequest.of(0, LIMIT)).stream()
				.map(s -> new TrainingItem(s.getId(), s.getTitle(), s.getSessionDate(), s.getOpenTime(), s.getCloseTime(),
						s.getOpenedAt() != null && s.getClosedAt() == null))
				.toList();
		return new PublicHomeResponse(events, news, trainings);
	}

	private static EventItem eventItem(EventResponse e) {
		return new EventItem(e.id(), e.title(), e.category(), e.startDate(), e.endDate(), e.location(), e.imageUrl(),
				e.registrationAvailable());
	}
}
