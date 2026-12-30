package id.pandawa.backend.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import id.pandawa.backend.dto.AttendanceDtos.CheckInRequest;
import id.pandawa.backend.exception.CheckInException;
import id.pandawa.backend.exception.CheckInException.Code;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.SessionCategory;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.security.AuthCookies;
import jakarta.servlet.http.Cookie;

/**
 * PP-16 (DIG-5): absensi saat puncak tanpa kunci baris sesi untuk sesi biasa, duplikat ditangani rapi,
 * kuota drilling tetap tidak bisa terlampaui walau mendaftar bersamaan, dan pengaman koneksi (statement_timeout).
 * Memakai database PostgreSQL yang sama dengan PandawaBackendApplicationTests (profil dev).
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.auth.cookie-secure=false" })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
class AttendanceConcurrencyTest {

	private static final double LAT = -6.2;
	private static final double LNG = 106.8;
	private static final String PASSWORD = "PasswordMember123";
	/** Origin bawaan development, wajib untuk request pengubah data (perlindungan CSRF DIG-4). */
	private static final String ORIGIN = "http://localhost:5173";

	@Autowired
	private AttendanceService attendanceService;
	@Autowired
	private AttendanceSessionRepository sessionRepository;
	@Autowired
	private MemberRepository memberRepository;
	@Autowired
	private PasswordEncoder passwordEncoder;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private DataSource dataSource;
	@Autowired
	private MockMvc mvc;

	private final List<Long> sessionIds = new ArrayList<>();
	private final List<Long> memberIds = new ArrayList<>();
	private Map<String, Object> clubLocation;

	@BeforeEach
	void setClubLocation() {
		clubLocation = jdbc.queryForMap("select attendance_latitude, attendance_longitude, attendance_radius from club_info where id = 1");
		jdbc.update("update club_info set attendance_latitude = ?, attendance_longitude = ?, attendance_radius = 50 where id = 1", LAT, LNG);
	}

	@AfterEach
	void cleanUp() {
		jdbc.update("update club_info set attendance_latitude = ?, attendance_longitude = ?, attendance_radius = ? where id = 1",
				clubLocation.get("attendance_latitude"), clubLocation.get("attendance_longitude"), clubLocation.get("attendance_radius"));
		sessionIds.forEach(id -> jdbc.update("delete from attendance_session where id = ?", id));
		memberIds.forEach(id -> jdbc.update("delete from member where id = ?", id));
	}

	@Test
	void checkInDoesNotWaitForSessionRowLock() throws Exception {
		AttendanceSession session = openSession();
		Member member = newMember(Gender.LAKI_LAKI);
		ExecutorService pool = Executors.newSingleThreadExecutor();
		// Transaksi lain memegang kunci baris sesi selama check-in berlangsung - kunci yang sama dengan UPDATE biasa
		// (mis. admin mengubah sesi). Versi lama mengambil FOR UPDATE di setiap check-in sehingga ikut antre di sini;
		// insert absensi sendiri hanya butuh FOR KEY SHARE (foreign key) yang tidak bentrok dengan kunci ini.
		try (Connection locker = dataSource.getConnection()) {
			locker.setAutoCommit(false);
			try (PreparedStatement ps = locker.prepareStatement("select id from attendance_session where id = ? for no key update")) {
				ps.setLong(1, session.getId());
				ps.executeQuery();
			}
			Instant start = Instant.now();
			Future<?> checkIn = pool.submit(() -> attendanceService.checkIn(member.getId(), session.getId(), here()));
			checkIn.get(10, TimeUnit.SECONDS);
			// Dulu check-in antre di kunci ini (lock_timeout 15 dtk); sekarang tidak menunggu sama sekali
			assertThat(Duration.between(start, Instant.now())).isLessThan(Duration.ofSeconds(5));
			locker.rollback();
		} finally {
			pool.shutdownNow();
		}
		assertThat(countAttendance(session)).isEqualTo(1);
	}

	@Test
	void manyMembersCheckingInAtOnceAreAllRecorded() throws Exception {
		AttendanceSession session = openSession();
		List<Member> members = new ArrayList<>();
		for (int i = 0; i < 30; i++) members.add(newMember(i % 2 == 0 ? Gender.LAKI_LAKI : Gender.PEREMPUAN));

		List<Object> results = runConcurrently(members.stream()
				.<Callable<Object>>map(m -> () -> attendanceService.checkIn(m.getId(), session.getId(), here()))
				.toList());

		assertThat(results).allSatisfy(r -> assertThat(r).isNotInstanceOf(Throwable.class));
		assertThat(countAttendance(session)).isEqualTo(30);
	}

	@Test
	void concurrentDuplicateCheckInGivesExactlyOneSuccessAndAlreadyCheckedIn() throws Exception {
		AttendanceSession session = openSession();
		Member member = newMember(Gender.PEREMPUAN);

		List<Callable<Object>> tasks = new ArrayList<>();
		for (int i = 0; i < 8; i++) tasks.add(() -> attendanceService.checkIn(member.getId(), session.getId(), here()));
		List<Object> results = runConcurrently(tasks);

		long ok = results.stream().filter(r -> !(r instanceof Throwable)).count();
		assertThat(ok).isEqualTo(1);
		// Semua yang gagal adalah penolakan yang jelas (ALREADY_CHECKED_IN -> HTTP 422), bukan error lain (500)
		assertThat(results.stream().filter(r -> r instanceof Throwable))
				.hasSize(7)
				.allSatisfy(r -> assertThat(r).isInstanceOfSatisfying(CheckInException.class,
						e -> assertThat(e.getCode()).isEqualTo(Code.ALREADY_CHECKED_IN)));
		assertThat(countAttendance(session)).isEqualTo(1);
	}

	@Test
	void drillingQuotaIsNeverExceededByConcurrentRegistrations() throws Exception {
		AttendanceSession session = quotaSession(3, 2);
		List<Member> men = new ArrayList<>();
		List<Member> women = new ArrayList<>();
		for (int i = 0; i < 10; i++) men.add(newMember(Gender.LAKI_LAKI));
		for (int i = 0; i < 6; i++) women.add(newMember(Gender.PEREMPUAN));
		List<Member> all = new ArrayList<>(men);
		all.addAll(women);

		List<Object> results = runConcurrently(all.stream().<Callable<Object>>map(m -> () -> {
			attendanceService.register(m.getId(), session.getId());
			return "ok";
		}).toList());

		assertThat(results.stream().filter(r -> r instanceof Throwable))
				.allSatisfy(r -> assertThat(r).isInstanceOfSatisfying(ConflictException.class,
						e -> assertThat(e.getMessage()).contains("sudah penuh")));
		assertThat(countByGender(session, Gender.LAKI_LAKI)).isEqualTo(3);
		assertThat(countByGender(session, Gender.PEREMPUAN)).isEqualTo(2);
	}

	@Test
	void quotaSessionStillRejectsCheckIn() {
		AttendanceSession session = quotaSession(3, 3);
		session.setOpenedAt(Instant.now());
		session.setOpenAt(Instant.now().minusSeconds(60));
		sessionRepository.save(session);
		Member member = newMember(Gender.LAKI_LAKI);

		org.assertj.core.api.Assertions.assertThatThrownBy(() -> attendanceService.checkIn(member.getId(), session.getId(), here()))
				.isInstanceOfSatisfying(CheckInException.class, e -> assertThat(e.getCode()).isEqualTo(Code.SESSION_CLOSED));
		assertThat(countAttendance(session)).isZero();
	}

	@Test
	void memberLogsInAndChecksInOverHttpAndDuplicateIsA422() throws Exception {
		AttendanceSession session = openSession();
		Member member = newMember(Gender.LAKI_LAKI);

		Cookie cookie = mvc.perform(post("/api/auth/login").header("Origin", ORIGIN).contentType(MediaType.APPLICATION_JSON)
						.content("{\"identifier\":\"" + member.getEmail() + "\",\"password\":\"" + PASSWORD + "\"}"))
				.andExpect(status().isOk())
				.andReturn().getResponse().getCookie(AuthCookies.NAME);
		assertThat(cookie).isNotNull();

		mvc.perform(get("/api/attendance").cookie(cookie)).andExpect(status().isOk());
		String body = "{\"latitude\":" + LAT + ",\"longitude\":" + LNG + ",\"accuracy\":10}";
		mvc.perform(post("/api/attendance/sessions/" + session.getId() + "/check-in").header("Origin", ORIGIN).cookie(cookie)
						.contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.method").value("BUTTON"));
		mvc.perform(post("/api/attendance/sessions/" + session.getId() + "/check-in").header("Origin", ORIGIN).cookie(cookie)
						.contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isUnprocessableContent())
				.andExpect(jsonPath("$.code").value("ALREADY_CHECKED_IN"));

		// Aturan geofence tidak berubah: di luar radius tetap ditolak
		Member far = newMember(Gender.PEREMPUAN);
		org.assertj.core.api.Assertions.assertThatThrownBy(() -> attendanceService.checkIn(far.getId(), session.getId(),
						new CheckInRequest(LAT + 0.01, LNG, 10.0, null)))
				.isInstanceOfSatisfying(CheckInException.class, e -> assertThat(e.getCode()).isEqualTo(Code.TOO_FAR));
		assertThat(countAttendance(session)).isEqualTo(1);
	}

	@Test
	void poolConnectionsHaveStatementAndLockTimeout() {
		assertThat(jdbc.queryForObject("show statement_timeout", String.class)).isEqualTo("30s");
		assertThat(jdbc.queryForObject("show lock_timeout", String.class)).isEqualTo("15s");
	}

	// ===== helper =====

	private static CheckInRequest here() {
		return new CheckInRequest(LAT, LNG, 10.0, null);
	}

	private AttendanceSession openSession() {
		AttendanceSession s = baseSession(SessionCategory.LATIHAN);
		s.setOpenAt(Instant.now().minusSeconds(60));
		s.setOpenedAt(Instant.now());
		return save(s);
	}

	/** Drilling berkuota yang pendaftarannya masih dibuka (sebelum jam buka sesi). */
	private AttendanceSession quotaSession(int male, int female) {
		AttendanceSession s = baseSession(SessionCategory.DRILLING);
		s.setOpenAt(Instant.now().plusSeconds(3600));
		s.setQuotaMale(male);
		s.setQuotaFemale(female);
		return save(s);
	}

	private AttendanceSession baseSession(SessionCategory category) {
		AttendanceSession s = new AttendanceSession();
		s.setTitle("Uji PP-16 " + UUID.randomUUID());
		s.setSessionDate(LocalDate.now(AttendanceService.JAKARTA));
		s.setOpenTime(LocalTime.now(AttendanceService.JAKARTA).withNano(0));
		s.setAutoCloseAt(AttendanceService.endOfDay(LocalDate.now(AttendanceService.JAKARTA)));
		s.setCategory(category);
		s.setQrSecret(AttendanceService.newQrSecret());
		return s;
	}

	private AttendanceSession save(AttendanceSession s) {
		AttendanceSession saved = sessionRepository.save(s);
		sessionIds.add(saved.getId());
		return saved;
	}

	private Member newMember(Gender gender) {
		Member m = new Member();
		m.setFullName("Member Uji PP-16");
		m.setEmail("pp16-" + UUID.randomUUID() + "@contoh.id");
		m.setPasswordHash(passwordEncoder.encode(PASSWORD));
		m.setStatus(MemberStatus.ACTIVE);
		m.setGender(gender);
		Member saved = memberRepository.save(m);
		memberIds.add(saved.getId());
		return saved;
	}

	/** Jalankan semua tugas serentak (dilepas bersamaan); hasilnya nilai kembalian atau exception-nya. */
	private static List<Object> runConcurrently(List<Callable<Object>> tasks) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(tasks.size());
		CountDownLatch start = new CountDownLatch(1);
		try {
			List<Future<Object>> futures = new ArrayList<>();
			for (Callable<Object> task : tasks) {
				futures.add(pool.submit(() -> {
					start.await();
					try {
						return task.call();
					} catch (Exception e) {
						return e;
					}
				}));
			}
			start.countDown();
			List<Object> results = new ArrayList<>();
			for (Future<Object> f : futures) results.add(f.get(60, TimeUnit.SECONDS));
			return results;
		} finally {
			pool.shutdownNow();
		}
	}

	private int countAttendance(AttendanceSession session) {
		return jdbc.queryForObject("select count(*) from attendance where session_id = ?", Integer.class, session.getId());
	}

	private int countByGender(AttendanceSession session, Gender gender) {
		return jdbc.queryForObject("select count(*) from attendance a join member m on m.id = a.member_id where a.session_id = ? and m.gender = ?",
				Integer.class, session.getId(), gender.name());
	}
}
