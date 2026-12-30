package id.pandawa.backend.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import id.pandawa.backend.service.admin.TrainingScheduleService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Buka sesi absensi saat jam bukanya tiba dan tutup saat jam tutup (atau 23:59) lewat; dicek tiap 30 detik. */
@Component
@RequiredArgsConstructor
@Slf4j
public class AttendanceScheduler {

	private final AttendanceService attendanceService;
	private final TrainingScheduleService trainingScheduleService;

	@Scheduled(initialDelayString = "PT20S", fixedDelayString = "PT30S")
	public void run() {
		int generated = trainingScheduleService.generateDue();
		if (generated > 0) {
			log.info("Jadwal latihan otomatis: {} sesi dibuat", generated);
		}
		int[] result = attendanceService.runSchedule();
		if (result[0] > 0 || result[1] > 0) {
			log.info("Absensi otomatis: {} sesi dibuka, {} sesi ditutup", result[0], result[1]);
		}
	}
}
