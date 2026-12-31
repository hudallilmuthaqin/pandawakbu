package id.pandawa.backend.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import id.pandawa.backend.service.AttendanceService.ScheduleResult;
import id.pandawa.backend.service.SchedulerLock.Job;
import id.pandawa.backend.service.admin.TrainingScheduleService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Buka sesi absensi saat jam bukanya tiba dan tutup saat jam tutup (atau 23:59) lewat; dicek tiap 30 detik.
 * PP-18: hanya satu instance backend yang menjalankannya pada satu waktu (SchedulerLock), dan setiap sesi diproses
 * dalam transaksi sendiri (AttendanceService.runSchedule).
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AttendanceScheduler {

	private final AttendanceService attendanceService;
	private final TrainingScheduleService trainingScheduleService;
	private final SchedulerLock schedulerLock;

	@Scheduled(initialDelayString = "PT20S", fixedDelayString = "PT30S")
	public void run() {
		schedulerLock.runExclusive(Job.ATTENDANCE_SCHEDULE, this::runOnce);
	}

	private void runOnce() {
		try {
			int generated = trainingScheduleService.generateDue();
			if (generated > 0) {
				log.info("Jadwal latihan otomatis: {} sesi dibuat", generated);
			}
		} catch (RuntimeException e) {
			// Pembuatan sesi dari jadwal gagal: buka/tutup sesi yang sudah ada tetap dijalankan
			log.error("Jadwal latihan otomatis gagal: {}", e.getMessage(), e);
		}
		ScheduleResult r = attendanceService.runSchedule();
		if (r.opened() > 0 || r.closed() > 0 || r.failed() > 0) {
			log.info("Absensi otomatis: {} sesi dibuka, {} sesi ditutup, {} gagal, {} ditunda", r.opened(), r.closed(), r.failed(),
					r.deferred());
		}
	}
}
