package id.pandawa.backend.service;

import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import id.pandawa.backend.model.Event;
import id.pandawa.backend.repository.EventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Notifikasi "event dimulai" ke peserta, mulai pukul 06.00 WIB pada hari pertama event.
 * Dicek berkala (bukan sekali di jam 06.00) agar tetap terkirim walau server sempat mati/restart pagi itu;
 * NotificationService menjamin tiap peserta hanya menerima sekali.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class EventStartNotifier {

	static final LocalTime SEND_FROM = LocalTime.of(6, 0);
	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	private final EventRepository eventRepository;
	private final NotificationService notificationService;

	@Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT10M")
	public void notifyEventsStartingToday() {
		ZonedDateTime now = ZonedDateTime.now(JAKARTA);
		if (now.toLocalTime().isBefore(SEND_FROM)) return;
		for (Event event : eventRepository.findByStartDate(now.toLocalDate())) {
			int sent = notificationService.eventStarted(event);
			if (sent > 0) {
				log.info("Notifikasi event dimulai: event {} -> {} peserta", event.getId(), sent);
			}
		}
	}
}
