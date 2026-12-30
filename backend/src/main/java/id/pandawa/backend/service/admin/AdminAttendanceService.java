package id.pandawa.backend.service.admin;

import id.pandawa.backend.model.SessionCategory;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.service.ActivityLogger;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.AttendanceUpdateRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.AttendeeRow;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Candidate;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ManualRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.MemberRecap;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.MemberRecapItem;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.QrResponse;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Recap;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.RecapRow;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionDetail;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRow;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Settings;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SettingsRequest;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Attendance;
import id.pandawa.backend.model.AttendanceMethod;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.TrainingMatchStatus;
import id.pandawa.backend.repository.AttendanceRepository;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.ClubInfoRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.repository.TrainingMatchRepository;
import id.pandawa.backend.service.Actor;
import id.pandawa.backend.service.AttendanceService;
import lombok.RequiredArgsConstructor;

/** Panel admin menu "Absensi": lokasi, sesi, QR, absen manual, rekap, dan CSV. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminAttendanceService {

	private static final DateTimeFormatter CSV_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(AttendanceService.JAKARTA);
	private static final Map<MemberCategory, String> CATEGORY_LABELS = Map.of(
			MemberCategory.ATLET, "Anggota", MemberCategory.PELATIH, "Pelatih", MemberCategory.PENGURUS, "Pengurus");
	private static final Map<AttendanceMethod, String> METHOD_LABELS = Map.of(
			AttendanceMethod.QR, "QR", AttendanceMethod.BUTTON, "Tombol", AttendanceMethod.MANUAL, "Manual", AttendanceMethod.CONTINUED, "Lanjutan",
			AttendanceMethod.REGISTERED, "Daftar drilling");

	private final AttendanceSessionRepository sessionRepository;
	private final AttendanceRepository attendanceRepository;
	private final ClubInfoRepository clubInfoRepository;
	private final MemberRepository memberRepository;
	private final TrainingMatchRepository matchRepository;
	private final ActivityLogger activity;
	private final AttendanceService attendanceService;

	// ===== Lokasi =====

	public Settings settings() {
		return Settings.from(club());
	}

	@Transactional
	public Settings saveSettings(SettingsRequest request) {
		ClubInfo club = club();
		club.setAttendanceLatitude(request.latitude());
		club.setAttendanceLongitude(request.longitude());
		club.setAttendanceRadius(request.radius());
		if (request.maxAccuracy() != null) club.setAttendanceMaxAccuracy(request.maxAccuracy());
		return Settings.from(club);
	}

	// ===== Sesi =====

	public Page<SessionRow> sessions(Pageable pageable) {
		Page<AttendanceSession> page = sessionRepository.findAllByOrderBySessionDateDescOpenTimeDescIdDesc(pageable);
		List<Long> ids = page.map(AttendanceSession::getId).toList();
		Map<Long, Long> counts = counts(ids);
		Map<Long, LocalDate> continuedTo = continuedTo(ids);
		return page.map(s -> SessionRow.from(s, counts.getOrDefault(s.getId(), 0L), continuedTo.get(s.getId())));
	}

	public SessionDetail detail(Long id) {
		AttendanceSession s = find(id);
		// Kok dari match selesai per member (kok satu match dihitung penuh untuk setiap pemainnya)
		Map<Long, Integer> matchKok = new HashMap<>();
		matchRepository.findBySession(id).stream().filter(m -> m.getStatus() == TrainingMatchStatus.DONE)
				.forEach(m -> m.getPlayers().forEach(p -> matchKok.merge(p.getMemberId(), m.getShuttles(), Integer::sum)));
		List<AttendeeRow> attendees = attendanceRepository.findBySession(id).stream()
				.map(a -> AttendeeRow.from(a, matchKok.getOrDefault(a.getMember().getId(), 0))).toList();
		return new SessionDetail(SessionRow.from(s, attendees.size(), continuedTo(List.of(id)).get(id)), attendees);
	}

	@Transactional
	public SessionDetail create(SessionRequest request, Actor by) {
		if (club().getAttendanceLatitude() == null) {
			throw new ConflictException("Atur dulu titik lokasi absensi sebelum membuat sesi.");
		}
		AttendanceSession s = new AttendanceSession();
		s.setQrSecret(AttendanceService.newQrSecret());
		s.setCourts(club().getTrainingCourts());
		s.setCreatedBy(by.name());
		s.setCreatedByPengurus(by.pengurus());
		apply(s, request);
		markHeldIfPast(s);
		sessionRepository.saveAndFlush(s);
		// Jam bukanya sudah lewat: langsung dibuka (tanpa menunggu penjadwal)
		if (!s.getOpenAt().isAfter(Instant.now()) && s.getAutoCloseAt().isAfter(Instant.now())) {
			attendanceService.open(s);
		}
		return detail(s.getId());
	}

	@Transactional
	public SessionDetail update(Long id, SessionRequest request) {
		AttendanceSession s = find(id);
		if (s.status() == AttendanceSessionStatus.ENDED) {
			throw new ConflictException("Sesi ini sudah diakhiri dan tidak bisa diubah.");
		}
		LocalDate oldDate = s.getSessionDate();
		Instant oldOpenAt = s.getOpenAt();
		apply(s, request);
		if (s.getOpenedAt() != null && !s.getOpenAt().equals(oldOpenAt)) {
			boolean attended = attendanceRepository.existsBySessionId(id);
			if (attended && !s.getSessionDate().equals(oldDate)) {
				throw new ConflictException("Sesi ini sudah punya data kehadiran, jadi tanggalnya tidak bisa diubah. Buat sesi baru untuk tanggal lain.");
			}
			// Ditunda sebelum ada yang absen: kembali "belum dibuka", lalu dibuka otomatis pada jam barunya
			if (!attended && s.getOpenAt().isAfter(Instant.now())) {
				s.setOpenedAt(null);
				s.setClosedAt(null);
			}
		}
		markHeldIfPast(s);
		return detail(id);
	}

	/**
	 * Sesi tanggal lampau (dicatat susulan oleh admin) langsung dianggap sudah berlangsung & ditutup: kehadirannya
	 * bisa dicatat manual dan ikut dihitung di rekap, tanpa notifikasi "absensi dibuka".
	 */
	private static void markHeldIfPast(AttendanceSession s) {
		if (s.status() != AttendanceSessionStatus.SCHEDULED || !s.getSessionDate().isBefore(LocalDate.now(AttendanceService.JAKARTA))) return;
		s.setOpenedAt(s.getOpenAt());
		s.setClosedAt(s.getAutoCloseAt());
	}

	@Transactional
	public void delete(Long id) {
		sessionRepository.delete(find(id));
	}

	@Transactional
	public SessionDetail open(Long id) {
		AttendanceSession s = find(id);
		requireNoRegistration(s);
		if (club().getAttendanceLatitude() == null) {
			throw new ConflictException("Atur dulu titik lokasi absensi sebelum membuka sesi.");
		}
		attendanceService.open(s);
		return detail(id);
	}

	@Transactional
	public SessionDetail close(Long id) {
		AttendanceSession s = find(id);
		requireNoRegistration(s);
		attendanceService.close(s);
		return detail(id);
	}

	/** Buka / tutup sesi hanya untuk latihan dan drilling tanpa batas; drilling berkuota memakai pendaftaran member. */
	private static void requireNoRegistration(AttendanceSession s) {
		if (s.hasQuota()) {
			throw new ConflictException("Drilling berkuota memakai pendaftaran member, jadi tidak perlu dibuka / ditutup.");
		}
	}

	/** Akhiri permanen: tidak bisa dibuka lagi (berbeda dengan tutup). */
	@Transactional
	public SessionDetail end(Long id) {
		attendanceService.end(find(id));
		return detail(id);
	}

	public QrResponse qr(Long id) {
		AttendanceSession s = find(id);
		if (s.status() != AttendanceSessionStatus.OPEN) {
			throw new ConflictException("QR hanya tersedia saat sesi dibuka.");
		}
		long period = AttendanceService.currentPeriod();
		int expiresIn = (int) (AttendanceService.QR_PERIOD_SECONDS - Instant.now().getEpochSecond() % AttendanceService.QR_PERIOD_SECONDS);
		return new QrResponse(AttendanceService.qrToken(s, period), expiresIn, AttendanceService.QR_PERIOD_SECONDS);
	}

	// ===== Absen manual =====

	/** Member aktif yang belum tercatat hadir di sesi ini. */
	public List<Candidate> candidates(Long id) {
		find(id);
		Set<Long> present = attendanceRepository.findBySession(id).stream().map(a -> a.getMember().getId()).collect(Collectors.toSet());
		return memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE)).stream()
				.filter(m -> !present.contains(m.getId()))
				.sorted(Comparator.comparing(Member::getFullName, String.CASE_INSENSITIVE_ORDER))
				.map(Candidate::from)
				.toList();
	}

	@Transactional
	public SessionDetail markManual(Long id, ManualRequest request, Actor by) {
		// Dikunci seperti absen member: dua pengurus yang mencatat member sama bersamaan diproses bergantian
		AttendanceSession s = sessionRepository.findForUpdate(id)
				.orElseThrow(() -> new ResourceNotFoundException("Sesi absensi tidak ditemukan"));
		if (s.status() == AttendanceSessionStatus.SCHEDULED) {
			throw new ConflictException("Sesi belum dibuka.");
		}
		String adminName = by.pengurus() ? by.name() + " (pengurus)" : by.name();
		Instant at = request.time() == null ? Instant.now()
				: s.getSessionDate().atTime(request.time()).atZone(AttendanceService.JAKARTA).toInstant();
		Set<Long> present = attendanceRepository.findBySession(id).stream().map(a -> a.getMember().getId()).collect(Collectors.toSet());
		for (Long memberId : new HashSet<>(request.memberIds())) {
			if (present.contains(memberId)) continue;
			Member m = memberRepository.findById(memberId).orElse(null);
			if (m == null || m.getStatus() != MemberStatus.ACTIVE) continue;
			Attendance a = new Attendance();
			a.setSession(s);
			a.setMember(m);
			a.setMethod(AttendanceMethod.MANUAL);
			a.setAttendedAt(at);
			a.setManualReason(request.reason().trim());
			a.setManualNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
			a.setRecordedBy(adminName);
			attendanceRepository.save(a);
			activity.log(m.getId(), ActivityCategory.ABSENSI, "Ditandai hadir manual",
					s.getTitle() + " · alasan " + a.getManualReason() + " · oleh " + adminName);
		}
		attendanceRepository.flush();
		return detail(id);
	}

	@Transactional
	public SessionDetail updateAttendance(Long sessionId, Long attendanceId, AttendanceUpdateRequest request, Actor by) {
		Attendance a = attendanceRepository.findByIdAndSessionId(attendanceId, sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Data kehadiran tidak ditemukan"));
		if (a.getShuttles() != request.shuttles()) {
			activity.log(a.getMember().getId(), ActivityCategory.LATIHAN, "Kok absensi diubah",
					a.getSession().getTitle() + " · tambahan " + a.getShuttles() + " → " + request.shuttles() + " kok · oleh " + who(by));
		}
		a.setShuttles(request.shuttles());
		a.setManualNote(request.note() == null || request.note().isBlank() ? null : request.note().trim());
		attendanceRepository.flush();
		return detail(sessionId);
	}

	@Transactional
	public void removeAttendance(Long sessionId, Long attendanceId, Actor by) {
		Attendance a = attendanceRepository.findByIdAndSessionId(attendanceId, sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Data kehadiran tidak ditemukan"));
		// Pemain yang masih main / antre tidak boleh dibatalkan absennya (papan match akan merujuk member yang tidak hadir)
		Long memberId = a.getMember().getId();
		if (matchRepository.findBySession(sessionId).stream()
				.anyMatch(m -> m.getStatus() != TrainingMatchStatus.DONE && m.involves(memberId))) {
			throw new ConflictException(a.getMember().getFullName()
					+ " masih ada di match yang main / antre. Selesaikan atau hapus match tersebut dulu.");
		}
		attendanceRepository.delete(a);
		activity.log(memberId, ActivityCategory.ABSENSI, "Absen dibatalkan", a.getSession().getTitle() + " · oleh " + who(by));
	}

	private static String who(Actor by) {
		return by.pengurus() ? by.name() + " (pengurus)" : "admin " + by.name();
	}

	// ===== Rekap =====

	public Recap recap(LocalDate from, LocalDate to, MemberCategory category, SessionCategory sessionCategory) {
		if (to.isBefore(from)) throw new FieldValidationException("to", "Tanggal akhir tidak boleh sebelum tanggal awal");
		SessionCategory kind = sessionCategory == null ? SessionCategory.LATIHAN : sessionCategory;
		List<AttendanceSession> sessions = sessionRepository.findHeldBetween(from, to).stream().filter(s -> s.getCategory() == kind).toList();
		Map<Long, AttendanceSession> byId = sessions.stream().collect(Collectors.toMap(AttendanceSession::getId, Function.identity()));
		List<Attendance> attendances = sessions.isEmpty() ? List.of() : attendanceRepository.findBySessions(byId.keySet());

		// Member aktif + member lain yang pernah hadir di periode ini
		Map<Long, Member> members = new LinkedHashMap<>();
		memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE)).forEach(m -> members.put(m.getId(), m));
		attendances.forEach(a -> members.putIfAbsent(a.getMember().getId(), a.getMember()));

		Map<Long, List<Attendance>> perMember = attendances.stream().collect(Collectors.groupingBy(a -> a.getMember().getId()));
		List<RecapRow> rows = new ArrayList<>();
		for (Member m : members.values()) {
			if (category != null && m.getCategory() != category) continue;
			rows.add(row(m, sessions, perMember.getOrDefault(m.getId(), List.of())));
		}
		rows.sort(Comparator.comparingInt(RecapRow::attended).reversed().thenComparing(RecapRow::fullName, String.CASE_INSENSITIVE_ORDER));

		int averagePerSession = sessions.isEmpty() ? 0 : Math.round((float) attendances.size() / sessions.size());
		int averagePercent = (int) Math.round(rows.stream().filter(r -> r.eligible() > 0).mapToInt(RecapRow::percent).average().orElse(0));
		return new Recap(from, to, sessions.size(), averagePerSession, averagePercent, rows);
	}

	public MemberRecap memberRecap(Long memberId, LocalDate from, LocalDate to, SessionCategory sessionCategory) {
		Member m = memberRepository.findById(memberId).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		SessionCategory kind = sessionCategory == null ? SessionCategory.LATIHAN : sessionCategory;
		List<AttendanceSession> sessions = sessionRepository.findHeldBetween(from, to).stream().filter(s -> s.getCategory() == kind).toList();
		List<Attendance> mine = sessions.isEmpty() ? List.of()
				: attendanceRepository.findByMemberAndSessions(memberId, sessions.stream().map(AttendanceSession::getId).toList());
		Map<Long, Attendance> bySession = mine.stream().collect(Collectors.toMap(a -> a.getSession().getId(), Function.identity()));
		LocalDate joined = joinedDate(m);
		List<MemberRecapItem> history = sessions.stream()
				.filter(s -> !s.getSessionDate().isBefore(joined) || bySession.containsKey(s.getId()))
				.filter(s -> AttendanceService.countsForMember(s, bySession.containsKey(s.getId())))
				.map(s -> {
					Attendance a = bySession.get(s.getId());
					return new MemberRecapItem(s.getId(), s.getTitle(), s.getSessionDate(), a != null,
							a == null ? null : a.getAttendedAt(), a == null ? null : a.getMethod(), a == null ? null : a.getManualReason());
				})
				.toList();
		Map<AttendanceMethod, Long> byMethod = mine.stream().collect(Collectors.groupingBy(Attendance::getMethod, Collectors.counting()));
		return new MemberRecap(row(m, sessions, mine),
				byMethod.getOrDefault(AttendanceMethod.QR, 0L).intValue(),
				byMethod.getOrDefault(AttendanceMethod.BUTTON, 0L).intValue(),
				byMethod.getOrDefault(AttendanceMethod.MANUAL, 0L).intValue(),
				history);
	}

	// ===== CSV =====

	public String sessionCsv(Long id) {
		AttendanceSession s = find(id);
		StringBuilder csv = new StringBuilder("No,Nama,No. Member,Kategori,Jam Hadir,Metode,Jarak (m),Kok,Alasan Manual,Catatan,Dicatat Oleh\n");
		int no = 1;
		for (Attendance a : attendanceRepository.findBySession(s.getId())) {
			Member m = a.getMember();
			csv.append(no++).append(',')
					.append(cell(m.getFullName())).append(',')
					.append(cell(m.getMemberNumber())).append(',')
					.append(cell(m.getCategory() == null ? null : CATEGORY_LABELS.get(m.getCategory()))).append(',')
					.append(cell(CSV_TIME.format(a.getAttendedAt()))).append(',')
					.append(cell(METHOD_LABELS.get(a.getMethod()))).append(',')
					.append(a.getDistanceM() == null ? "" : a.getDistanceM()).append(',')
					.append(a.getShuttles()).append(',')
					.append(cell(a.getManualReason())).append(',')
					.append(cell(a.getManualNote())).append(',')
					.append(cell(a.getRecordedBy())).append('\n');
		}
		return csv.toString();
	}

	public String sessionCsvName(Long id) {
		AttendanceSession s = find(id);
		return "absensi-" + s.getSessionDate() + "-" + slug(s.getTitle()) + ".csv";
	}

	public String recapCsv(LocalDate from, LocalDate to, MemberCategory category, SessionCategory sessionCategory) {
		Recap recap = recap(from, to, category, sessionCategory);
		StringBuilder csv = new StringBuilder("No,Nama,No. Member,Kategori,Hadir,Tidak Hadir,Total Sesi,Persentase,Terakhir Hadir\n");
		int no = 1;
		for (RecapRow r : recap.rows()) {
			csv.append(no++).append(',')
					.append(cell(r.fullName())).append(',')
					.append(cell(r.memberNumber())).append(',')
					.append(cell(r.category() == null ? null : CATEGORY_LABELS.get(r.category()))).append(',')
					.append(r.attended()).append(',')
					.append(r.absent()).append(',')
					.append(r.eligible()).append(',')
					.append(r.percent()).append("%,")
					.append(r.lastAttended() == null ? "" : r.lastAttended()).append('\n');
		}
		return csv.toString();
	}

	// ===== Helper =====

	/** Hitungan satu member: sesi sebelum member bergabung tidak dihitung sebagai tidak hadir. */
	private static RecapRow row(Member m, List<AttendanceSession> sessions, List<Attendance> mine) {
		LocalDate joined = joinedDate(m);
		Set<Long> attendedIds = mine.stream().map(a -> a.getSession().getId()).collect(Collectors.toSet());
		int eligible = (int) sessions.stream()
				.filter(s -> !s.getSessionDate().isBefore(joined) || attendedIds.contains(s.getId()))
				.filter(s -> AttendanceService.countsForMember(s, attendedIds.contains(s.getId())))
				.count();
		int attended = attendedIds.size();
		LocalDate last = mine.stream().map(a -> a.getSession().getSessionDate()).max(Comparator.naturalOrder()).orElse(null);
		int percent = eligible == 0 ? 0 : Math.round(attended * 100f / eligible);
		return new RecapRow(m.getId(), m.getFullName(), m.getMemberNumber(), m.getPhotoUrl(), m.getCategory(),
				attended, eligible, Math.max(0, eligible - attended), percent, last);
	}

	private static LocalDate joinedDate(Member m) {
		return LocalDate.ofInstant(m.getCreatedAt(), AttendanceService.JAKARTA);
	}

	private void apply(AttendanceSession s, SessionRequest request) {
		LocalTime close = request.closeTime();
		if (close != null && !close.isAfter(request.openTime())) {
			throw new FieldValidationException("closeTime", "Jam tutup harus setelah jam buka");
		}
		SessionCategory category = request.category() == null ? SessionCategory.LATIHAN : request.category();
		s.setCategory(category);
		// Kuota hanya untuk drilling; latihan selalu tanpa batas
		s.setQuotaMale(category == SessionCategory.DRILLING ? request.quotaMale() : null);
		s.setQuotaFemale(category == SessionCategory.DRILLING ? request.quotaFemale() : null);
		s.setTitle(request.title().trim());
		s.setSessionDate(request.sessionDate());
		s.setOpenTime(request.openTime().withSecond(0).withNano(0));
		s.setCloseTime(close == null ? null : close.withSecond(0).withNano(0));
		s.setOpenAt(s.getSessionDate().atTime(s.getOpenTime()).atZone(AttendanceService.JAKARTA).toInstant());
		s.setAutoCloseAt(close == null ? AttendanceService.endOfDay(s.getSessionDate())
				: s.getSessionDate().atTime(s.getCloseTime()).atZone(AttendanceService.JAKARTA).toInstant());
		Instant publishAt = request.publishAt() == null ? null
				: request.publishAt().withSecond(0).withNano(0).atZone(AttendanceService.JAKARTA).toInstant();
		if (publishAt != null && publishAt.isAfter(s.getOpenAt())) {
			throw new FieldValidationException("publishAt", "Waktu publish tidak boleh setelah jam buka sesi");
		}
		s.setPublishAt(publishAt);
	}

	/** id sesi -> tanggal sesi lanjutannya (lewat tengah malam). */
	private Map<Long, LocalDate> continuedTo(List<Long> ids) {
		if (ids.isEmpty()) return Map.of();
		Map<Long, LocalDate> result = new HashMap<>();
		for (AttendanceSession next : sessionRepository.findByContinuedFromIdIn(ids)) {
			result.put(next.getContinuedFrom().getId(), next.getSessionDate());
		}
		return result;
	}

	private Map<Long, Long> counts(List<Long> ids) {
		Map<Long, Long> counts = new HashMap<>();
		if (!ids.isEmpty()) {
			for (Object[] row : attendanceRepository.countBySessions(ids)) counts.put((Long) row[0], (Long) row[1]);
		}
		return counts;
	}

	private AttendanceSession find(Long id) {
		return sessionRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Sesi absensi tidak ditemukan"));
	}

	private ClubInfo club() {
		return clubInfoRepository.findAll().stream().findFirst()
				.orElseThrow(() -> new IllegalStateException("Data info klub belum ada"));
	}

	private static String slug(String s) {
		return s.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
	}

	private static String cell(String value) {
		if (value == null) return "";
		// Cegah rumus Excel/Sheets (CSV injection): sel yang diawali = + - @ tab atau CR diberi tanda petik
		String v = value.matches("(?s)^[=+\\-@\t\r].*") ? "'" + value : value;
		return '"' + v.replace("\"", "\"\"") + '"';
	}
}
