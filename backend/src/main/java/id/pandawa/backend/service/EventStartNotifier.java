package id.pandawa.backend.service;

import java.time.Duration;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import id.pandawa.backend.model.Event;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.service.SchedulerLock.Job;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Notifikasi "event dimulai" ke peserta, mulai pukul 06.00 WIB pada hari pertama event.
 * Dicek berkala (bukan sekali di jam 06.00) agar tetap terkirim walau server sempat mati/restart pagi itu;
 * NotificationService menjamin tiap peserta hanya menerima sekali.
 * PP-18: hanya satu instance backend yang menjalankannya (SchedulerLock); satu event yang gagal tidak menghentikan
 * event lain dan dicoba ulang dengan penundaan bertahap (ItemBackoff).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class EventStartNotifier {

	static final LocalTime SEND_FROM = LocalTime.of(6, 0);
	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	private final EventRepository eventRepository;
	private final NotificationService notificationService;
	private final SchedulerLock schedulerLock;
	private final ItemBackoff backoff = new ItemBackoff("Notifikasi event dimulai", Duration.ofMinutes(10), Duration.ofHours(2));

	@Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT10M")
	public void notifyEventsStartingToday() {
		schedulerLock.runExclusive(Job.EVENT_START_NOTIFIER, () -> runAt(ZonedDateTime.now(JAKARTA)));
	}

	void runAt(ZonedDateTime now) {
		if (now.toLocalTime().isBefore(SEND_FROM)) return;
		for (Event event : eventRepository.findByStartDate(now.toLocalDate())) {
			String item = "event " + event.getId();
			if (backoff.shouldSkip(item)) continue;
			try {
				// Transaksi per event (NotificationService @Transactional)
				int sent = notificationService.eventStarted(event);
				backoff.succeeded(item);
				if (sent > 0) {
					log.info("Notifikasi event dimulai: event {} -> {} peserta", event.getId(), sent);
				}
			} catch (RuntimeException e) {
				backoff.failed(item, e);
			}
		}
	}
}
