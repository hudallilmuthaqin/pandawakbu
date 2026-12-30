package id.pandawa.backend.service.pengurus;

import id.pandawa.backend.model.SessionCategory;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.PengurusDtos.Overview;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchSettings;
import id.pandawa.backend.dto.PengurusDtos.SessionRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionDetail;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRow;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.service.Actor;
import id.pandawa.backend.service.ActivityLogger;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.service.AttendanceService;
import id.pandawa.backend.service.admin.AdminAttendanceService;
import id.pandawa.backend.service.training.TrainingMatchService;
import lombok.RequiredArgsConstructor;

/**
 * Menu "Match" pengurus: memakai service yang sama dengan panel admin (data tersimpan di tabel yang sama,
 * jadi langsung tampil di panel admin), dengan batasan: hanya sesi hari ini (WIB) yang bisa dibuat / dikelola.
 */
@Service
@RequiredArgsConstructor
public class PengurusService {

	private static final int HISTORY_SIZE = 10;

	private final AttendanceSessionRepository sessionRepository;
	private final AdminAttendanceService attendanceService;
	private final TrainingMatchService matchService;
	private final ActivityLogger activity;

	public static LocalDate today() {
		return LocalDate.now(AttendanceService.JAKARTA);
	}

	@Transactional(readOnly = true)
	public Overview overview() {
		LocalDate today = today();
		List<SessionRow> rows = attendanceService.sessions(PageRequest.of(0, 40)).getContent();
		// Sesi yang sudah diakhiri pindah ke riwayat walaupun tanggalnya hari ini
		List<SessionRow> todays = rows.stream()
				.filter(r -> r.sessionDate().equals(today) && r.status() != AttendanceSessionStatus.ENDED).toList();
		// Sesi kemarin yang belum diakhiri: masih bisa dicatat manual (absen lewat aplikasi sudah ditutup)
		List<SessionRow> pending = rows.stream()
				.filter(r -> r.sessionDate().equals(today.minusDays(1)) && r.status() != AttendanceSessionStatus.ENDED).toList();
		List<SessionRow> history = rows.stream()
				.filter(r -> !todays.contains(r) && !pending.contains(r))
				.filter(r -> r.sessionDate().isBefore(today) || r.status() == AttendanceSessionStatus.ENDED)
				.limit(HISTORY_SIZE).toList();
		MatchSettings settings = matchService.settings();
		List<SessionRow> upcoming = rows.stream()
				.filter(r -> r.sessionDate().isAfter(today) && r.status() != AttendanceSessionStatus.ENDED)
				.sorted(java.util.Comparator.comparing(SessionRow::sessionDate).thenComparing(SessionRow::openTime))
				.toList();
		return new Overview(today, todays, pending, history, settings.courts(), settings.courtsLocked(), upcoming);
	}

	/** Satu sesi per hari: kalau sudah ada (dari admin atau pengurus lain), pengurus tinggal mengelolanya. */
	@Transactional
	public SessionDetail create(SessionRequest r, Actor by) {
		LocalDate today = today();
		// Pengurus membuat sesi Latihan; satu sesi latihan per hari (drilling dibuat admin / jadwal)
		if (sessionRepository.existsBySessionDateAndCategoryAndEndedAtIsNull(today, SessionCategory.LATIHAN)) {
			throw new ConflictException("Sesi hari ini sudah ada. Buka sesi tersebut untuk mengelola kehadiran dan match.");
		}
		SessionDetail created = attendanceService.create(
				new AdminAttendanceDtos.SessionRequest(r.title(), today, r.openTime(), r.closeTime(), SessionCategory.LATIHAN, null, null, null), by);
		Long id = created.session().id();
		activity.log(by.memberId(), ActivityCategory.LATIHAN, "Membuat sesi latihan", r.title() + " · buka " + r.openTime());
		// Bila dikunci admin, jumlah lapangan mengikuti default admin (nilai dari pengurus diabaikan)
		if (!matchService.settings().courtsLocked() && r.courts() != created.session().courts()) matchService.setCourts(id, r.courts());
		return attendanceService.detail(id);
	}

	/** Catat aksi pengurus di jejak aktivitasnya sendiri (menu Audit), dengan nama sesinya. */
	@Transactional
	public void logAction(Actor by, Long sessionId, String title, String detail) {
		String session = sessionRepository.findById(sessionId).map(AttendanceSession::getTitle).orElse("sesi #" + sessionId);
		activity.log(by.memberId(), ActivityCategory.LATIHAN, title, detail == null ? session : session + " · " + detail);
	}

	/** Penjaga semua aksi pengurus pada sesi tertentu. */
	@Transactional(readOnly = true)
	/**
	 * Pengurus mengelola sesi hari ini, plus sesi kemarin yang belum diakhiri (untuk mencatat manual
	 * member yang datang setelah 00:00).
	 */
	public void requireToday(Long sessionId) {
		AttendanceSession s = sessionRepository.findById(sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Sesi absensi tidak ditemukan"));
		LocalDate today = today();
		boolean pendingYesterday = s.getSessionDate().equals(today.minusDays(1)) && s.status() != AttendanceSessionStatus.ENDED;
		if (!s.getSessionDate().equals(today) && !pendingYesterday) {
			throw new ForbiddenException("Pengurus hanya bisa mengelola sesi hari ini dan sesi kemarin yang belum diakhiri.");
		}
	}
}
