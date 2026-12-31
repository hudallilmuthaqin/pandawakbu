package id.pandawa.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.model.Event;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.service.SchedulerLock.Job;

/** PP-18: satu event yang gagal dinotifikasikan tidak menghentikan event lain dan tidak diulang tiap putaran. */
class EventStartNotifierTest {

	private static final ZonedDateTime MORNING = ZonedDateTime.of(2026, 12, 31, 7, 0, 0, 0, ZoneId.of("Asia/Jakarta"));

	private final EventRepository events = mock(EventRepository.class);
	private final NotificationService notifications = mock(NotificationService.class);
	private final SchedulerLock lock = mock(SchedulerLock.class);
	private final EventStartNotifier notifier = new EventStartNotifier(events, notifications, lock);

	@Test
	void failingEventDoesNotStopTheOthersAndIsBackedOff() {
		Event broken = event(1L);
		Event ok = event(2L);
		when(events.findByStartDate(LocalDate.of(2026, 12, 31))).thenReturn(List.of(broken, ok));
		when(notifications.eventStarted(argThat(e -> e != null && e.getId() == 1L))).thenThrow(new IllegalStateException("simulasi"));
		when(notifications.eventStarted(argThat(e -> e != null && e.getId() == 2L))).thenReturn(3);

		notifier.runAt(MORNING);
		verify(notifications, times(1)).eventStarted(ok);

		// Putaran berikutnya (10 menit kemudian): event yang gagal masih dalam masa tunda
		notifier.runAt(MORNING.plusMinutes(1));
		verify(notifications, times(1)).eventStarted(broken);
		verify(notifications, times(2)).eventStarted(ok);
	}

	@Test
	void nothingIsSentBeforeSixInTheMorning() {
		notifier.runAt(MORNING.withHour(5));
		verify(events, never()).findByStartDate(any());
	}

	@Test
	void scheduledEntryPointRunsUnderTheDistributedLock() {
		notifier.notifyEventsStartingToday();
		verify(lock).runExclusive(argThat(j -> j == Job.EVENT_START_NOTIFIER), any());
	}

	@Test
	void backoffGrowsAndIsCapped() {
		ItemBackoff b = new ItemBackoff("uji", java.time.Duration.ofSeconds(30), java.time.Duration.ofMinutes(30));
		assertThat(b.delayAfter(1)).hasSeconds(30);
		assertThat(b.delayAfter(2)).hasSeconds(60);
		assertThat(b.delayAfter(7)).hasMinutes(30);
		assertThat(b.delayAfter(100)).hasMinutes(30);
		b.failed("x", new IllegalStateException("a"));
		assertThat(b.shouldSkip("x")).isTrue();
		assertThat(b.snapshot().get("x").count()).isEqualTo(1);
		b.succeeded("x");
		assertThat(b.shouldSkip("x")).isFalse();
	}

	private static Event event(long id) {
		Event e = new Event();
		e.setId(id);
		return e;
	}
}
