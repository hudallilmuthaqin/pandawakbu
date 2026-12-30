package id.pandawa.backend.service.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalTime;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.TrainingSchedule;

class TrainingScheduleBlocksTest {

	private static AttendanceSession session(String createdBy, String open, String close) {
		AttendanceSession s = new AttendanceSession();
		s.setCreatedBy(createdBy);
		s.setOpenTime(LocalTime.parse(open));
		s.setCloseTime(close == null ? null : LocalTime.parse(close));
		return s;
	}

	private static TrainingSchedule schedule(String open, String close) {
		TrainingSchedule s = new TrainingSchedule();
		s.setOpenTime(LocalTime.parse(open));
		s.setCloseTime(close == null ? null : LocalTime.parse(close));
		return s;
	}

	@Test
	void morningScheduleDoesNotBlockEveningSchedule() {
		assertThat(TrainingScheduleService.blocks(session(TrainingScheduleService.CREATOR, "07:00", null), schedule("19:00", null))).isFalse();
	}

	@Test
	void sameOpenTimeFromAnotherScheduleBlocks() {
		assertThat(TrainingScheduleService.blocks(session(TrainingScheduleService.CREATOR, "19:00", null), schedule("19:00", null))).isTrue();
	}

	@Test
	void manualSessionBlocksOnlyWhenOverlapping() {
		assertThat(TrainingScheduleService.blocks(session("Admin", "18:30", null), schedule("19:00", "21:00"))).isTrue();
		assertThat(TrainingScheduleService.blocks(session("Admin", "07:00", "09:00"), schedule("19:00", "21:00"))).isFalse();
	}
}
