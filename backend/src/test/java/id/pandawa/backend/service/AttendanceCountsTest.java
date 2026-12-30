package id.pandawa.backend.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.model.AttendanceSession;

class AttendanceCountsTest {

	private static final LocalDate TODAY = LocalDate.now(AttendanceService.JAKARTA);

	private static AttendanceSession session(LocalDate date, boolean opened, boolean closed, boolean ended) {
		AttendanceSession s = new AttendanceSession();
		s.setSessionDate(date);
		if (opened) s.setOpenedAt(Instant.now());
		if (closed) s.setClosedAt(Instant.now());
		if (ended) s.setEndedAt(Instant.now());
		return s;
	}

	@Test
	void openSessionCountsOnlyForMembersWhoAttended() {
		AttendanceSession open = session(TODAY, true, false, false);
		assertThat(AttendanceService.countsForMember(open, true)).isTrue();
		assertThat(AttendanceService.countsForMember(open, false)).isFalse();
	}

	@Test
	void sessionClosedTodayDoesNotCountYet() {
		// Masih bisa dibuka kembali hari ini, jadi belum dihitung "tidak hadir"
		assertThat(AttendanceService.countsForMember(session(TODAY, true, true, false), false)).isFalse();
	}

	@Test
	void sessionClosedOnPastDayCountsForEveryone() {
		assertThat(AttendanceService.countsForMember(session(TODAY.minusDays(1), true, true, false), false)).isTrue();
	}

	@Test
	void endedSessionCountsForEveryone() {
		assertThat(AttendanceService.countsForMember(session(TODAY, true, true, true), false)).isTrue();
	}
}
