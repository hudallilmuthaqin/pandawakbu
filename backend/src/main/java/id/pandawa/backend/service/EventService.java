package id.pandawa.backend.service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Event;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.EventRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventService {

	static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	public enum When {
		UPCOMING,
		PAST
	}

	private final EventRepository eventRepository;
	private final EventRegistrationRepository registrationRepository;

	/** Carousel di beranda. */
	public List<EventResponse> findUpcoming(int limit, Long viewerId) {
		LocalDate today = LocalDate.now(JAKARTA);
		List<Event> events = eventRepository.findByEndDateGreaterThanEqualOrderByStartDateAsc(today, PageRequest.of(0, limit));
		return toResponses(events, today, viewerId);
	}

	/** Halaman "Event": akan datang (terdekat dulu) atau selesai (terbaru dulu). */
	public Page<EventResponse> findPage(When when, Long viewerId, int page, int size) {
		LocalDate today = LocalDate.now(JAKARTA);
		Page<Event> events = when == When.PAST
				? eventRepository.findByEndDateLessThan(today, PageRequest.of(page, size, Sort.by("startDate").descending()))
				: eventRepository.findByEndDateGreaterThanEqual(today, PageRequest.of(page, size, Sort.by("startDate")));
		Pageable pageable = events.getPageable();
		return new PageImpl<>(toResponses(events.getContent(), today, viewerId), pageable, events.getTotalElements());
	}

	public EventResponse findById(Long id, Long viewerId) {
		Event event = eventRepository.findById(id)
				.orElseThrow(() -> new ResourceNotFoundException("Event tidak ditemukan"));
		return toResponses(List.of(event), LocalDate.now(JAKARTA), viewerId).get(0);
	}

	/** Lengkapi event dengan jumlah pendaftar & kategori yang sudah didaftari viewer (2 query untuk semua event). */
	private List<EventResponse> toResponses(List<Event> events, LocalDate today, Long viewerId) {
		if (events.isEmpty()) return List.of();
		List<Long> ids = events.stream().map(Event::getId).toList();

		Map<Long, Long> counts = new HashMap<>();
		for (Object[] row : registrationRepository.countByEventIds(ids)) {
			counts.put((Long) row[0], (Long) row[1]);
		}
		Map<Long, List<String>> mine = new HashMap<>();
		for (Object[] row : registrationRepository.findMemberCategories(viewerId, ids)) {
			mine.computeIfAbsent((Long) row[0], k -> new ArrayList<>()).add((String) row[1]);
		}

		return events.stream()
				.map(e -> EventResponse.from(e, today, counts.getOrDefault(e.getId(), 0L),
						mine.getOrDefault(e.getId(), List.of())))
				.toList();
	}
}
