package id.pandawa.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.SessionCategory;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.service.AttendanceService.ScheduleResult;
import id.pandawa.backend.service.SchedulerLock.Job;

/**
 * PP-18: penjadwal absensi memproses setiap sesi dalam transaksi sendiri (satu gagal tidak membatalkan yang lain,
 * yang gagal ditunda bertahap - tidak diulang tiap 30 detik), dan hanya satu instance yang menjalankan job
 * terjadwal pada satu waktu (advisory lock PostgreSQL). Notifikasi disimulasikan lewat mock agar bisa dibuat gagal.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.push.worker.enabled=false" })
@ActiveProfiles("dev")
class SchedulerIsolationTest {

	private static final String FAILING = "GAGAL PP-18 ";

	@MockitoBean
	private NotificationService notificationService;
	@Autowired
	private AttendanceService attendanceService;
	@Autowired
	private AttendanceScheduler attendanceScheduler;
	@Autowired
	private AttendanceSessionRepository sessionRepository;
	@Autowired
	private SchedulerLock schedulerLock;
	@Autowired
	private DataSource dataSource;
	@Autowired
	private JdbcTemplate jdbc;

	private final List<Long> sessionIds = new ArrayList<>();

	@BeforeEach
	void setUp() {
		attendanceService.resetScheduleBackoff();
		// Sesi jatuh tempo lain di database bersama (sisa test lain) jangan ikut mengganggu hitungan
		jdbc.update("UPDATE attendance_session SET closed_at = now(), ended_at = now() WHERE closed_at IS NULL AND title LIKE 'Uji PP-18%'");
		jdbc.update("UPDATE attendance_session SET closed_at = now(), ended_at = now() WHERE closed_at IS NULL AND title LIKE 'GAGAL PP-18%'");
	}

	@AfterEach
	void tearDown() {
		sessionIds.forEach(id -> jdbc.update("DELETE FROM attendance_session WHERE id = ?", id));
		attendanceService.resetScheduleBackoff();
		reset(notificationService);
	}

	@Test
	void oneFailingSessionDoesNotRollBackTheOthersAndIsBackedOff() {
		AttendanceSession failing = dueSession(FAILING + UUID.randomUUID());
		AttendanceSession healthy = dueSession("Uji PP-18 " + UUID.randomUUID());
		when(notificationService.attendanceOpened(argThat(s -> s != null && s.getTitle().startsWith(FAILING))))
				.thenThrow(new IllegalStateException("layanan notifikasi error (simulasi)"));

		ScheduleResult first = attendanceService.runSchedule();

		// (penjadwal latar belakang di context test bisa lebih dulu mencoba sesi yang sama -> tercatat ditunda)
		assertThat(first.failed() + first.deferred()).isGreaterThanOrEqualTo(1);
		assertThat(reload(healthy).getOpenedAt()).as("sesi sehat tetap dibuka").isNotNull();
		assertThat(reload(failing).getOpenedAt()).as("perubahan sesi yang gagal dibatalkan").isNull();

		// Putaran berikutnya (30 detik kemudian di production): sesi yang gagal ditunda, tidak dicoba lagi
		ScheduleResult second = attendanceService.runSchedule();
		assertThat(second.deferred()).isGreaterThanOrEqualTo(1);
		verify(notificationService, times(1)).attendanceOpened(argThat(s -> s != null && s.getId().equals(failing.getId())));

		// Setelah masa tunda (disimulasikan) dan penyebabnya pulih, sesi dibuka
		reset(notificationService);
		attendanceService.resetScheduleBackoff();
		attendanceService.runSchedule();
		assertThat(reload(failing).getOpenedAt()).isNotNull();
	}

	@Test
	void dueSessionsAreClosedIndependently() {
		AttendanceSession a = openSessionDueToClose("Uji PP-18 tutup " + UUID.randomUUID());
		AttendanceSession b = openSessionDueToClose("Uji PP-18 tutup " + UUID.randomUUID());
		ScheduleResult r = attendanceService.runSchedule();
		assertThat(r.closed()).isGreaterThanOrEqualTo(2);
		assertThat(reload(a).getClosedAt()).isNotNull();
		assertThat(reload(b).getClosedAt()).isNotNull();
	}

	@Test
	void schedulerSkipsTheRoundWhileAnotherInstanceHoldsTheLock() throws Exception {
		AttendanceSession due = dueSession("Uji PP-18 kunci " + UUID.randomUUID());
		try (Connection otherInstance = dataSource.getConnection()) {
			advisory(otherInstance, "pg_advisory_lock", Job.ATTENDANCE_SCHEDULE);
			attendanceScheduler.run();
			assertThat(reload(due).getOpenedAt()).as("instance lain sedang menjalankan job: putaran dilewati").isNull();
			advisory(otherInstance, "pg_advisory_unlock", Job.ATTENDANCE_SCHEDULE);
		}
		attendanceScheduler.run();
		assertThat(reload(due).getOpenedAt()).isNotNull();
	}

	@Test
	void lockIsExclusiveAndReleasedEvenWhenTheJobThrows() throws Exception {
		CountDownLatch started = new CountDownLatch(1);
		CountDownLatch finish = new CountDownLatch(1);
		ExecutorService pool = Executors.newSingleThreadExecutor();
		try {
			Future<Boolean> first = pool.submit(() -> schedulerLock.runExclusive(Job.EVENT_START_NOTIFIER, () -> {
				started.countDown();
				await(finish);
			}));
			assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
			AtomicBoolean ranTwice = new AtomicBoolean();
			assertThat(schedulerLock.runExclusive(Job.EVENT_START_NOTIFIER, () -> ranTwice.set(true))).isFalse();
			assertThat(ranTwice).isFalse();
			// Job lain tidak terhalang
			assertThat(schedulerLock.runExclusive(Job.ATTENDANCE_SCHEDULE, () -> { })).isTrue();
			finish.countDown();
			assertThat(first.get(10, TimeUnit.SECONDS)).isTrue();
		} finally {
			finish.countDown();
			pool.shutdownNow();
		}

		try {
			schedulerLock.runExclusive(Job.EVENT_START_NOTIFIER, () -> {
				throw new IllegalStateException("job error");
			});
		} catch (IllegalStateException expected) {
			// diteruskan ke pemanggil (penjadwal Spring mencatatnya)
		}
		assertThat(schedulerLock.runExclusive(Job.EVENT_START_NOTIFIER, () -> { })).as("kunci dilepas walau job error").isTrue();
	}

	private AttendanceSession dueSession(String title) {
		AttendanceSession s = base(title);
		s.setOpenAt(Instant.now().minusSeconds(60));
		return save(s);
	}

	private AttendanceSession openSessionDueToClose(String title) {
		AttendanceSession s = base(title);
		s.setOpenAt(Instant.now().minusSeconds(3600));
		s.setOpenedAt(Instant.now().minusSeconds(3600));
		s.setAutoCloseAt(Instant.now().minusSeconds(5));
		return save(s);
	}

	private static AttendanceSession base(String title) {
		AttendanceSession s = new AttendanceSession();
		s.setTitle(title);
		s.setSessionDate(LocalDate.now(AttendanceService.JAKARTA));
		s.setOpenTime(LocalTime.now(AttendanceService.JAKARTA).withNano(0));
		s.setAutoCloseAt(AttendanceService.endOfDay(LocalDate.now(AttendanceService.JAKARTA)));
		s.setCategory(SessionCategory.LATIHAN);
		s.setQrSecret(AttendanceService.newQrSecret());
		return s;
	}

	private AttendanceSession save(AttendanceSession s) {
		AttendanceSession saved = sessionRepository.saveAndFlush(s);
		sessionIds.add(saved.getId());
		return saved;
	}

	private AttendanceSession reload(AttendanceSession s) {
		return sessionRepository.findById(s.getId()).orElseThrow();
	}

	private static void advisory(Connection c, String function, Job job) throws Exception {
		try (PreparedStatement ps = c.prepareStatement("SELECT " + function + "(?, ?)")) {
			ps.setInt(1, SchedulerLock.NAMESPACE);
			ps.setInt(2, job.id);
			ps.execute();
		}
	}

	private static void await(CountDownLatch latch) {
		try {
			latch.await(10, TimeUnit.SECONDS);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
	}
}
