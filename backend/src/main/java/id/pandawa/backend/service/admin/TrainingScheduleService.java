package id.pandawa.backend.service.admin;

import id.pandawa.backend.model.SessionCategory;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.TreeSet;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ScheduleRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ScheduleResponse;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRequest;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.TrainingSchedule;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.TrainingScheduleRepository;
import id.pandawa.backend.service.Actor;
import id.pandawa.backend.service.AttendanceService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Panel admin: jadwal latihan otomatis + pembuatan sesinya oleh penjadwal. */
@Service
@RequiredArgsConstructor
@Slf4j
@Transactional(readOnly = true)
public class TrainingScheduleService {

	/** Nama pembuat sesi dari jadwal (CreatorBadge menampilkannya sebagai "Otomatis"). */
	static final String CREATOR = "Otomatis (jadwal)";

	private final TrainingScheduleRepository scheduleRepository;
	private final AttendanceSessionRepository sessionRepository;
	private final AdminAttendanceService attendanceService;

	public List<ScheduleResponse> list() {
		return scheduleRepository.findAllByOrderByIdAsc().stream().map(ScheduleResponse::from).toList();
	}

	@Transactional
	public ScheduleResponse create(ScheduleRequest request) {
		TrainingSchedule s = new TrainingSchedule();
		apply(s, request);
		return ScheduleResponse.from(scheduleRepository.save(s));
	}

	@Transactional
	public ScheduleResponse update(Long id, ScheduleRequest request) {
		TrainingSchedule s = find(id);
		apply(s, request);
		return ScheduleResponse.from(s);
	}

	@Transactional
	public void delete(Long id) {
		scheduleRepository.delete(find(id));
	}

	/**
	 * Dipanggil penjadwal tiap 30 detik: untuk jadwal aktif yang berlaku hari ini dan belum diproses, buat sesinya
	 * (dibuka otomatis saat jam buka; langsung dibuka bila jam bukanya sudah lewat). Kalau hari ini sudah ada sesi
	 * lain di jam yang sama (lihat blocks), jadwal dilewati. Tiap jadwal hanya diproses sekali per hari, jadi sesi yang dihapus
	 * admin tidak dibuat ulang.
	 */
	// Tanpa transaksi luar: kegagalan membuat satu sesi (mis. lokasi belum diatur) tidak membatalkan
	// penandaan last_generated_on, jadi tidak dicoba ulang tiap 30 detik.
	@Transactional(propagation = Propagation.NOT_SUPPORTED)
	public int generateDue() {
		LocalDate today = LocalDate.now(AttendanceService.JAKARTA);
		LocalTime now = LocalTime.now(AttendanceService.JAKARTA);
		int created = 0;
		for (TrainingSchedule s : scheduleRepository.findByActiveTrueOrderByIdAsc()) {
			if (!s.runsOn(today) || today.equals(s.getLastGeneratedOn())) continue;
			// Belum waktunya terbit: sesi dibuat mulai jam publish (kosong = sejak 00:00)
			if (s.getPublishTime() != null && now.isBefore(s.getPublishTime())) continue;
			s.setLastGeneratedOn(today);
			scheduleRepository.save(s);
			if (sessionRepository.findBySessionDateAndCategoryAndEndedAtIsNull(today, s.getCategory()).stream().anyMatch(x -> blocks(x, s))) {
				log.info("Jadwal '{}' dilewati: sudah ada sesi {} di jam yang sama hari ini", s.getTitle(), s.getCategory());
				continue;
			}
			try {
				attendanceService.create(new SessionRequest(s.getTitle(), today, s.getOpenTime(), s.getCloseTime(), s.getCategory(),
						s.getQuotaMale(), s.getQuotaFemale(), null),
						new Actor(CREATOR, false, null));
				created++;
			} catch (RuntimeException e) {
				log.warn("Jadwal latihan '{}' gagal membuat sesi: {}", s.getTitle(), e.getMessage());
			}
		}
		return created;
	}

	/**
	 * Sesi yang sudah ada menggantikan jadwal ini? Sesi dari jadwal lain hanya bila jam bukanya sama (jadwal pagi &
	 * malam sama-sama dibuat); sesi buatan admin / pengurus bila waktunya beririsan (tanpa jam tutup = sampai 23:59).
	 */
	static boolean blocks(AttendanceSession existing, TrainingSchedule s) {
		if (CREATOR.equals(existing.getCreatedBy())) return existing.getOpenTime().equals(s.getOpenTime());
		LocalTime existingEnd = existing.getCloseTime() == null ? LocalTime.MAX : existing.getCloseTime();
		LocalTime end = s.getCloseTime() == null ? LocalTime.MAX : s.getCloseTime();
		return existing.getOpenTime().isBefore(end) && s.getOpenTime().isBefore(existingEnd);
	}

	private void apply(TrainingSchedule s, ScheduleRequest request) {
		if (request.closeTime() != null && !request.closeTime().isAfter(request.openTime())) {
			throw new FieldValidationException("closeTime", "Jam tutup harus setelah jam buka");
		}
		if (request.publishTime() != null && request.publishTime().isAfter(request.openTime())) {
			throw new FieldValidationException("publishTime", "Jam publish tidak boleh setelah jam buka");
		}
		s.setTitle(request.title().trim());
		s.setDays(new TreeSet<>(request.days()).stream().map(String::valueOf).collect(Collectors.joining(",")));
		s.setPublishTime(request.publishTime() == null ? null : request.publishTime().withSecond(0).withNano(0));
		s.setOpenTime(request.openTime().withSecond(0).withNano(0));
		s.setCloseTime(request.closeTime() == null ? null : request.closeTime().withSecond(0).withNano(0));
		s.setActive(request.active());
		SessionCategory category = request.category() == null ? SessionCategory.LATIHAN : request.category();
		s.setCategory(category);
		s.setQuotaMale(category == SessionCategory.DRILLING ? request.quotaMale() : null);
		s.setQuotaFemale(category == SessionCategory.DRILLING ? request.quotaFemale() : null);
	}

	private TrainingSchedule find(Long id) {
		return scheduleRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Jadwal tidak ditemukan"));
	}
}
