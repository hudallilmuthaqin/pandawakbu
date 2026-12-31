package id.pandawa.backend.service;

import id.pandawa.backend.model.SessionCategory;
import id.pandawa.backend.model.Gender;
import java.nio.charset.StandardCharsets;
import java.security.InvalidKeyException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.AttendanceDtos.CheckInRequest;
import id.pandawa.backend.dto.AttendanceDtos.CheckInResult;
import id.pandawa.backend.dto.AttendanceDtos.HistoryItem;
import id.pandawa.backend.dto.AttendanceDtos.OpenSession;
import id.pandawa.backend.dto.AttendanceDtos.Overview;
import id.pandawa.backend.dto.AttendanceDtos.UpcomingSession;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.CheckInException;
import id.pandawa.backend.exception.CheckInException.Code;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Attendance;
import id.pandawa.backend.model.AttendanceMethod;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.repository.AttendanceRepository;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.ClubInfoRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.repository.TrainingMatchRepository;
import id.pandawa.backend.model.TrainingMatch;
import id.pandawa.backend.model.TrainingMatchStatus;
import id.pandawa.backend.service.training.TrainingMatchService;
import lombok.RequiredArgsConstructor;

/**
 * Absensi member: absen lewat tombol atau scan QR, keduanya wajib berada dalam radius dari titik lokasi klub.
 * Juga berisi aturan buka/tutup sesi yang dipakai admin & penjadwal otomatis, serta pembuatan token QR.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AttendanceService {

	public static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	/** QR berganti tiap 30 detik; QR periode sebelumnya masih diterima agar member yang sedang memindai tidak gagal. */
	public static final int QR_PERIOD_SECONDS = 30;

	private static final SecureRandom RANDOM = new SecureRandom();

	private final AttendanceSessionRepository sessionRepository;
	private final AttendanceRepository attendanceRepository;
	private final ClubInfoRepository clubInfoRepository;
	private final MemberRepository memberRepository;
	private final NotificationService notificationService;
	private final TrainingMatchService trainingMatchService;
	private final TrainingMatchRepository matchRepository;
	private final ActivityLogger activity;
	private final PlatformTransactionManager transactionManager;
	private final ItemBackoff scheduleBackoff = new ItemBackoff("Absensi otomatis", Duration.ofSeconds(30), Duration.ofMinutes(30));

	// ===== Member =====

	@Transactional(readOnly = true)
	public Overview overview(Long memberId) {
		Member member = memberRepository.findById(memberId).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		ClubInfo club = club();

		// Drilling berkuota memakai pendaftaran (tidak ada absen), jadi tidak tampil sebagai sesi yang dibuka
		List<AttendanceSession> open = sessionRepository.findOpen().stream().filter(s -> !s.hasQuota()).toList();
		LocalDate joined = LocalDate.ofInstant(member.getCreatedAt(), JAKARTA);
		List<AttendanceSession> held = sessionRepository.findHeldSince(joined);

		List<Long> ids = new ArrayList<>(held.stream().map(AttendanceSession::getId).toList());
		open.forEach(s -> ids.add(s.getId()));
		Map<Long, Attendance> mine = ids.isEmpty() ? Map.of()
				: attendanceRepository.findByMemberAndSessions(memberId, ids).stream()
						.collect(Collectors.toMap(a -> a.getSession().getId(), Function.identity()));

		LocalDate today = LocalDate.now(JAKARTA);
		LocalDate monthStart = today.withDayOfMonth(1);
		// Rekap kehadiran hanya menghitung sesi LATIHAN (drilling dipisah)
		List<AttendanceSession> thisMonth = held.stream()
				.filter(s -> s.getCategory() == SessionCategory.LATIHAN)
				.filter(s -> !s.getSessionDate().isBefore(monthStart) && !s.getSessionDate().isAfter(today.withDayOfMonth(today.lengthOfMonth())))
				.filter(s -> countsForMember(s, mine.containsKey(s.getId())))
				.toList();
		int monthAttended = (int) thisMonth.stream().filter(s -> mine.containsKey(s.getId())).count();

		// Drilling hanya tampil di riwayat bila member ikut (tidak ikut drilling bukan "tidak hadir")
		List<HistoryItem> history = held.stream()
				.filter(s -> mine.containsKey(s.getId()) || (s.getCategory() == SessionCategory.LATIHAN && countsForMember(s, false)))
				.limit(50)
				.map(s -> {
					Attendance a = mine.get(s.getId());
					return new HistoryItem(s.getId(), s.getTitle(), s.getSessionDate(), a != null,
							a == null ? null : a.getAttendedAt(), a == null ? null : a.getMethod(), s.getCategory());
				})
				.toList();

		return new Overview(
				open.stream().map(s -> OpenSession.from(s, mine.get(s.getId()),
						s.hasQuota() ? attendanceRepository.countBySessionAndGender(s.getId(), Gender.LAKI_LAKI) : 0,
						s.hasQuota() ? attendanceRepository.countBySessionAndGender(s.getId(), Gender.PEREMPUAN) : 0)).toList(),
				club.getAttendanceLatitude() != null && club.getAttendanceLongitude() != null,
				club.getAttendanceLatitude(),
				club.getAttendanceLongitude(),
				club.getAttendanceRadius(),
				club.getAttendanceMaxAccuracy(),
				monthAttended,
				thisMonth.size(),
				attendanceRepository.countByMember(memberId, SessionCategory.LATIHAN),
				history,
				trainingMatchService.today(memberId),
				upcoming(member, open));
	}

	/** Jadwal berikutnya untuk member, termasuk status pendaftaran drilling berkuota. */
	private List<UpcomingSession> upcoming(Member member, List<AttendanceSession> open) {
		Instant now = Instant.now();
		List<AttendanceSession> list = sessionRepository
				.findUpcomingForMembers(LocalDate.now(JAKARTA), now, org.springframework.data.domain.PageRequest.of(0, 10)).stream()
				.filter(s -> open.stream().noneMatch(o -> o.getId().equals(s.getId())))
				.toList();
		List<Long> ids = list.stream().map(AttendanceSession::getId).toList();
		Set<Long> mine = ids.isEmpty() ? Set.of()
				: attendanceRepository.findByMemberAndSessions(member.getId(), ids).stream().map(a -> a.getSession().getId())
						.collect(Collectors.toSet());
		return list.stream().map(s -> {
			boolean reg = s.hasQuota();
			long male = reg ? attendanceRepository.countBySessionAndGender(s.getId(), Gender.LAKI_LAKI) : 0;
			long female = reg ? attendanceRepository.countBySessionAndGender(s.getId(), Gender.PEREMPUAN) : 0;
			Integer myQuota = member.getGender() == null ? null : s.quotaFor(member.getGender());
			long myUsed = member.getGender() == Gender.LAKI_LAKI ? male : female;
			return new UpcomingSession(s.getId(), s.getTitle(), s.getSessionDate(), s.getOpenTime(), s.getCloseTime(),
					s.getCategory(), s.getQuotaMale(), s.getQuotaFemale(), reg, reg && registrationOpen(s, now),
					mine.contains(s.getId()), male, female, reg && myQuota != null && myUsed >= myQuota);
		}).toList();
	}

	/** Pendaftaran drilling dibuka sejak sesi tampil sampai jam buka sesi. */
	private static boolean registrationOpen(AttendanceSession s, Instant now) {
		return s.status() != AttendanceSessionStatus.ENDED && now.isBefore(s.getOpenAt())
				&& (s.getPublishAt() == null || !s.getPublishAt().isAfter(now));
	}

	/** Member mendaftar drilling berkuota; kuota per jenis kelamin dikunci per sesi. */
	@Transactional
	public void register(Long memberId, Long sessionId) {
		Member me = memberRepository.findById(memberId).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		if (me.getStatus() != MemberStatus.ACTIVE) throw new ForbiddenException("Akun Anda belum disetujui pengurus. Fitur ini hanya untuk member aktif.");
		AttendanceSession s = sessionRepository.findForUpdate(sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Sesi tidak ditemukan"));
		if (!s.hasQuota()) throw new ConflictException("Sesi ini tidak memakai pendaftaran.");
		if (!registrationOpen(s, Instant.now())) throw new ConflictException("Pendaftaran drilling ini sudah ditutup.");
		if (attendanceRepository.existsBySessionIdAndMemberId(sessionId, memberId)) return;
		Gender gender = me.getGender();
		if (gender == null) throw new ConflictException("Lengkapi jenis kelamin di profil dulu untuk mendaftar drilling.");
		Integer quota = s.quotaFor(gender);
		if (quota != null && attendanceRepository.countBySessionAndGender(sessionId, gender) >= quota) {
			throw new ConflictException("Kuota drilling " + (gender == Gender.LAKI_LAKI ? "putra" : "putri") + " sudah penuh.");
		}
		Attendance a = new Attendance();
		a.setSession(s);
		a.setMember(me);
		a.setMethod(AttendanceMethod.REGISTERED);
		a.setAttendedAt(Instant.now());
		try {
			attendanceRepository.saveAndFlush(a);
		} catch (DataIntegrityViolationException e) {
			return; // dua permintaan bersamaan dari member yang sama
		}
		activity.log(memberId, ActivityCategory.ABSENSI, "Daftar drilling", s.getTitle());
	}

	/** Member membatalkan pendaftaran drilling sebelum jam buka sesi. */
	@Transactional
	public void unregister(Long memberId, Long sessionId) {
		AttendanceSession s = sessionRepository.findForUpdate(sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Sesi tidak ditemukan"));
		Attendance a = attendanceRepository.findBySessionIdAndMemberId(sessionId, memberId).orElse(null);
		if (a == null) return;
		if (a.getMethod() != AttendanceMethod.REGISTERED) throw new ConflictException("Kehadiran ini dicatat pengurus. Hubungi pengurus untuk membatalkan.");
		if (!registrationOpen(s, Instant.now())) throw new ConflictException("Pendaftaran sudah ditutup. Hubungi pengurus untuk membatalkan.");
		attendanceRepository.delete(a);
		activity.log(memberId, ActivityCategory.ABSENSI, "Batal daftar drilling", s.getTitle());
	}

	public CheckInResult checkIn(Long memberId, Long sessionId, CheckInRequest request) {
		// Lapisan kedua (selain hak akses token): hanya member yang sudah disetujui admin yang bisa absen
		Member me = memberRepository.findById(memberId).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		if (me.getStatus() != MemberStatus.ACTIVE) throw new ForbiddenException("Akun Anda belum disetujui pengurus. Fitur ini hanya untuk member aktif.");
		// Tanpa kunci baris sesi (PP-16): absen hanya untuk sesi tanpa kuota, jadi tidak ada hitungan yang perlu dijaga.
		// Absen ganda dicegah constraint UNIQUE(session_id, member_id) -> ALREADY_CHECKED_IN di bawah. Kunci baris sesi
		// (findForUpdate) hanya dipakai pendaftaran drilling berkuota (register/unregister) agar kuota tidak terlewati.
		// Dulu semua absen satu sesi antre di kunci ini dan yang menunggu memegang koneksi pool sampai 15 detik.
		AttendanceSession session = sessionRepository.findById(sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Sesi absensi tidak ditemukan"));
		if (session.hasQuota()) {
			throw new CheckInException(Code.SESSION_CLOSED, "Drilling ini memakai pendaftaran dari aplikasi, tidak perlu absen.");
		}
		if (session.status() != AttendanceSessionStatus.OPEN) {
			throw new CheckInException(Code.SESSION_CLOSED, "Sesi absensi ini sedang tidak dibuka.");
		}
		if (LocalDate.now(JAKARTA).isAfter(session.getSessionDate())) {
			throw new CheckInException(Code.SESSION_CLOSED,
					"Absen lewat aplikasi hanya sampai pukul 23:59. Hubungi pengurus untuk dicatat manual.");
		}
		if (attendanceRepository.existsBySessionIdAndMemberId(sessionId, memberId)) {
			throw new CheckInException(Code.ALREADY_CHECKED_IN, "Anda sudah absen di sesi ini.");
		}

		boolean viaQr = request.qrToken() != null && !request.qrToken().isBlank();
		if (viaQr) {
			verifyQrToken(session, request.qrToken().trim());
		}

		ClubInfo club = club();
		if (club.getAttendanceLatitude() == null || club.getAttendanceLongitude() == null) {
			throw new CheckInException(Code.LOCATION_NOT_SET, "Lokasi absensi belum diatur pengurus. Hubungi admin.");
		}
		Integer accuracy = request.accuracy() == null ? null : (int) Math.round(request.accuracy());
		if (accuracy == null) {
			throw new CheckInException(Code.LOW_ACCURACY, "Akurasi GPS tidak terbaca. Aktifkan lokasi akurat / GPS lalu coba lagi.");
		}
		if (accuracy > club.getAttendanceMaxAccuracy()) {
			throw new CheckInException(Code.LOW_ACCURACY,
					"Sinyal GPS kurang akurat (±" + accuracy + " m). Aktifkan lokasi akurat / GPS lalu coba lagi.");
		}
		int distance = (int) Math.round(distanceMeters(request.latitude(), request.longitude(),
				club.getAttendanceLatitude(), club.getAttendanceLongitude()));
		int radius = club.getAttendanceRadius();
		if (distance > radius) {
			throw new CheckInException(Code.TOO_FAR,
					"Anda berada " + distance + " m dari lokasi PB. Pandawa. Batas absen " + radius + " m.", distance, radius);
		}

		Member member = memberRepository.getReferenceById(memberId);
		Attendance a = new Attendance();
		a.setSession(session);
		a.setMember(member);
		a.setMethod(viaQr ? AttendanceMethod.QR : AttendanceMethod.BUTTON);
		a.setAttendedAt(Instant.now());
		a.setLatitude(request.latitude());
		a.setLongitude(request.longitude());
		a.setDistanceM(distance);
		a.setAccuracyM(accuracy);
		try {
			attendanceRepository.saveAndFlush(a);
		} catch (DataIntegrityViolationException e) {
			// Dua permintaan bersamaan dari member yang sama
			throw new CheckInException(Code.ALREADY_CHECKED_IN, "Anda sudah absen di sesi ini.");
		}
		activity.log(memberId, ActivityCategory.ABSENSI, viaQr ? "Absen lewat scan QR" : "Absen lewat tombol",
				session.getTitle() + " · " + distance + " m dari lapangan");
		return new CheckInResult(session.getId(), session.getTitle(), a.getAttendedAt(), a.getMethod(), distance);
	}

	// ===== Buka / tutup sesi (dipakai admin & penjadwal) =====

	/** Buka sesi sekarang (manual oleh admin atau otomatis saat jam buka) lalu kirim notifikasi ke member aktif. */
	public void open(AttendanceSession session) {
		if (session.status() == AttendanceSessionStatus.ENDED) {
			throw new ConflictException("Sesi ini sudah diakhiri dan tidak bisa dibuka lagi.");
		}
		// Absen lewat aplikasi hanya sampai 23:59 di hari sesi; setelah itu dicatat manual
		if (LocalDate.now(JAKARTA).isAfter(session.getSessionDate())) {
			throw new ConflictException("Hari sesi ini sudah lewat, jadi sesi tidak bisa dibuka lagi. Catat kehadiran secara manual.");
		}
		if (session.status() == AttendanceSessionStatus.OPEN) return;
		Instant now = Instant.now();
		if (session.status() == AttendanceSessionStatus.CLOSED) {
			// Dibuka kembali: batas tutup otomatis paling cepat 23:59 hari ini agar tidak langsung tertutup lagi
			session.setClosedAt(null);
			Instant endOfToday = endOfDay(LocalDate.now(JAKARTA));
			if (session.getAutoCloseAt().isBefore(endOfToday)) session.setAutoCloseAt(endOfToday);
		}
		if (session.getOpenedAt() == null) session.setOpenedAt(now);
		// Drilling berkuota tidak ada absen, jadi tidak perlu notifikasi "absensi dibuka"
		if (!session.hasQuota()) notificationService.attendanceOpened(session);
	}

	public void close(AttendanceSession session) {
		if (session.status() == AttendanceSessionStatus.OPEN) {
			session.setClosedAt(Instant.now());
		}
	}

	/**
	 * Akhiri sesi permanen (juga untuk sesi yang belum pernah dibuka = dibatalkan). closed_at ikut diisi supaya
	 * penjadwal tidak membuka / menutup / melanjutkannya lagi.
	 */
	public void end(AttendanceSession session) {
		if (session.status() == AttendanceSessionStatus.ENDED) return;
		Instant now = Instant.now();
		if (session.getClosedAt() == null) session.setClosedAt(now);
		session.setEndedAt(now);
	}

	/** Hasil satu putaran penjadwal: sesi dibuka, ditutup, gagal, dan yang ditunda karena gagal sebelumnya. */
	public record ScheduleResult(int opened, int closed, int failed, int deferred) {
	}

	private enum Outcome {
		DONE, SKIPPED, FAILED, DEFERRED
	}

	/**
	 * Jalankan buka/tutup otomatis yang sudah jatuh tempo; dipanggil berkala oleh AttendanceScheduler.
	 * <p>
	 * PP-18: setiap sesi diproses dalam transaksinya sendiri (baris sesi dikunci, kondisi jatuh tempo dicek ulang).
	 * Satu sesi yang gagal (mis. notifikasi error) tidak membatalkan sesi lain, dan tidak dicoba ulang tiap 30 detik
	 * tanpa batas: ditunda bertahap 30 dtk ... 30 mnt dengan jejak di log (lihat ItemBackoff).
	 */
	@Transactional(propagation = Propagation.NOT_SUPPORTED)
	public ScheduleResult runSchedule() {
		Instant now = Instant.now();
		TransactionTemplate tx = new TransactionTemplate(transactionManager);
		int[] counts = new int[4];
		for (AttendanceSession due : sessionRepository.findDueToOpen(now)) {
			// Sesi yang hari/jam tutupnya sudah lewat sebelum sempat dibuka tidak dibuka lagi (dicatat manual)
			if (!due.getAutoCloseAt().isAfter(now)) continue;
			Outcome o = runItem(tx, "buka sesi " + due.getId(), due.getId(), s -> isDueToOpen(s, now), this::open);
			count(counts, o, 0);
		}
		// Ditutup otomatis pada jam tutupnya (paling lambat 23:59). Tidak ada lagi sesi lanjutan lewat tengah malam:
		// yang datang setelah 00:00 dicatat manual oleh pengurus / admin.
		for (AttendanceSession due : sessionRepository.findDueToClose(now)) {
			Outcome o = runItem(tx, "tutup sesi " + due.getId(), due.getId(), s -> isDueToClose(s, now), this::close);
			count(counts, o, 1);
		}
		return new ScheduleResult(counts[0], counts[1], counts[2], counts[3]);
	}

	private static void count(int[] counts, Outcome o, int doneIndex) {
		switch (o) {
			case DONE -> counts[doneIndex]++;
			case FAILED -> counts[2]++;
			case DEFERRED -> counts[3]++;
			case SKIPPED -> { }
		}
	}

	private Outcome runItem(TransactionTemplate tx, String item, Long sessionId, Predicate<AttendanceSession> stillDue,
			Consumer<AttendanceSession> action) {
		if (scheduleBackoff.shouldSkip(item)) return Outcome.DEFERRED;
		try {
			Boolean done = tx.execute(status -> {
				AttendanceSession s = sessionRepository.findForUpdate(sessionId).orElse(null);
				// Sudah dibuka/ditutup admin atau instance lain sejak daftar diambil
				if (s == null || !stillDue.test(s)) return false;
				action.accept(s);
				return true;
			});
			scheduleBackoff.succeeded(item);
			return Boolean.TRUE.equals(done) ? Outcome.DONE : Outcome.SKIPPED;
		} catch (RuntimeException e) {
			scheduleBackoff.failed(item, e);
			return Outcome.FAILED;
		}
	}

	private static boolean isDueToOpen(AttendanceSession s, Instant now) {
		return s.getOpenedAt() == null && s.getClosedAt() == null && !s.getOpenAt().isAfter(now) && s.getAutoCloseAt().isAfter(now);
	}

	private static boolean isDueToClose(AttendanceSession s, Instant now) {
		return s.getOpenedAt() != null && s.getClosedAt() == null && !s.getAutoCloseAt().isAfter(now);
	}

	/** Untuk test: lupakan penundaan item yang gagal. */
	void resetScheduleBackoff() {
		scheduleBackoff.clear();
	}

	/**
	 * Sesi ikut dihitung untuk seorang member (hadir / tidak hadir) bila member sudah absen, atau bila sesi sudah
	 * ditutup / diakhiri. Selama sesi masih dibuka, member yang belum absen belum dianggap tidak hadir.
	 */
	public static boolean countsForMember(AttendanceSession session, boolean attended) {
		if (attended) return true;
		// Tidak hadir baru dihitung saat sesi diakhiri, atau sudah ditutup dan harinya sudah lewat.
		// Sesi yang hanya ditutup di hari yang sama masih bisa dibuka kembali, jadi belum dihitung.
		AttendanceSessionStatus st = session.status();
		return st == AttendanceSessionStatus.ENDED
				|| (st == AttendanceSessionStatus.CLOSED && session.getSessionDate().isBefore(LocalDate.now(JAKARTA)));
	}

	public static Instant endOfDay(LocalDate date) {
		return date.atTime(LocalTime.of(23, 59, 59)).atZone(JAKARTA).toInstant();
	}

	public static String newQrSecret() {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		return HexFormat.of().formatHex(bytes);
	}

	// ===== QR =====

	/** Token QR untuk periode 30 detik saat ini: "{sessionId}.{periode}.{tanda tangan}". */
	public static String qrToken(AttendanceSession session, long period) {
		return session.getId() + "." + period + "." + sign(session, period);
	}

	public static long currentPeriod() {
		return Instant.now().getEpochSecond() / QR_PERIOD_SECONDS;
	}

	private void verifyQrToken(AttendanceSession session, String token) {
		String[] parts = token.split("\\.");
		if (parts.length != 3 || !parts[0].equals(String.valueOf(session.getId()))) {
			throw new CheckInException(Code.QR_INVALID, "QR ini bukan QR absensi sesi ini.");
		}
		long period;
		try {
			period = Long.parseLong(parts[1]);
		} catch (NumberFormatException e) {
			throw new CheckInException(Code.QR_INVALID, "QR absensi tidak valid.");
		}
		if (!MessageDigest.isEqual(sign(session, period).getBytes(StandardCharsets.US_ASCII), parts[2].getBytes(StandardCharsets.US_ASCII))) {
			throw new CheckInException(Code.QR_INVALID, "QR absensi tidak valid.");
		}
		long now = currentPeriod();
		if (period < now - 1 || period > now + 1) {
			throw new CheckInException(Code.QR_EXPIRED, "QR sudah berganti. Scan ulang QR di layar.");
		}
	}

	private static String sign(AttendanceSession session, long period) {
		try {
			Mac mac = Mac.getInstance("HmacSHA256");
			mac.init(new SecretKeySpec(session.getQrSecret().getBytes(StandardCharsets.US_ASCII), "HmacSHA256"));
			byte[] full = mac.doFinal((session.getId() + ":" + period).getBytes(StandardCharsets.US_ASCII));
			return Base64.getUrlEncoder().withoutPadding().encodeToString(Arrays.copyOf(full, 12));
		} catch (NoSuchAlgorithmException | InvalidKeyException e) {
			throw new IllegalStateException(e);
		}
	}

	// ===== Lokasi =====

	/** Jarak dua titik GPS (rumus haversine), dalam meter. */
	static double distanceMeters(double lat1, double lon1, double lat2, double lon2) {
		double r = 6_371_000;
		double dLat = Math.toRadians(lat2 - lat1);
		double dLon = Math.toRadians(lon2 - lon1);
		double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
				+ Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
		return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
	}

	private ClubInfo club() {
		return clubInfoRepository.findAll().stream().findFirst()
				.orElseThrow(() -> new IllegalStateException("Data info klub belum ada"));
	}
}
