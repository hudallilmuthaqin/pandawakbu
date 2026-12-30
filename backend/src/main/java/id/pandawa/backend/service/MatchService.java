package id.pandawa.backend.service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.dto.MatchDayResponse;
import id.pandawa.backend.dto.MatchResponse;
import id.pandawa.backend.dto.admin.MatchRequest;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Event;
import id.pandawa.backend.model.EventMatch;
import id.pandawa.backend.model.EventMatchDay;
import id.pandawa.backend.repository.EventMatchDayRepository;
import id.pandawa.backend.repository.EventMatchRepository;
import id.pandawa.backend.repository.EventRepository;
import lombok.RequiredArgsConstructor;

/** Jadwal pertandingan event: dibaca member, dikelola admin. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MatchService {

	private final EventMatchRepository matchRepository;
	private final BidService bidService;
	private final EventRepository eventRepository;
	private final EventMatchDayRepository dayRepository;
	private final ImageStorageService imageStorage;

	/** Semua pertandingan event, urut tanggal-jam-lapangan, bernomor per divisi. */
	public List<MatchResponse> schedule(Long eventId) {
		int scoreSets = findEvent(eventId).getScoreSets();
		LocalDate today = LocalDate.now(EventService.JAKARTA);
		Map<String, Integer> counters = new HashMap<>();
		List<MatchResponse> result = new ArrayList<>();
		for (EventMatch m : matchRepository.findSchedule(eventId)) {
			int number = counters.merge(m.groupLabel().toLowerCase(), 1, Integer::sum);
			result.add(MatchResponse.from(m, number, today, scoreSets));
		}
		return result;
	}

	public MatchResponse detail(Long eventId, Long matchId) {
		return schedule(eventId).stream()
				.filter(m -> m.id().equals(matchId))
				.findFirst()
				.orElseThrow(() -> new ResourceNotFoundException("Pertandingan tidak ditemukan"));
	}

	@Transactional
	public MatchResponse create(Long eventId, MatchRequest request) {
		Event event = findEvent(eventId);
		EventMatch match = new EventMatch();
		match.setEvent(event);
		apply(match, event, request);
		Long id = matchRepository.saveAndFlush(match).getId();
		return detail(eventId, id);
	}

	@Transactional
	public MatchResponse update(Long eventId, Long matchId, MatchRequest request) {
		EventMatch match = findMatch(eventId, matchId);
		apply(match, match.getEvent(), request);
		matchRepository.flush();
		// Hasil pertandingan berubah: selesaikan Bid (notifikasi menang / kalah / batal)
		bidService.settle(match);
		return detail(eventId, matchId);
	}

	@Transactional
	public void delete(Long eventId, Long matchId) {
		matchRepository.delete(findMatch(eventId, matchId));
	}

	/** Kategori harus salah satu kategori event; kosong = tanpa kategori. */
	private static String validCategory(Event event, String category) {
		if (category == null || category.isBlank()) return null;
		String cat = category.trim();
		if (!EventResponse.competitionOptions(event).contains(cat)) {
			throw new FieldValidationException("category", "Kategori tidak tersedia di event ini");
		}
		return cat;
	}

	private void apply(EventMatch match, Event event, MatchRequest request) {
		if (request.matchDate().isBefore(event.getStartDate()) || (event.getEndDate() != null && request.matchDate().isAfter(event.getEndDate()))) {
			throw new FieldValidationException("matchDate", "Tanggal harus di dalam periode event");
		}
		List<MatchRequest.SetScore> sets = request.sets() == null ? List.of() : request.sets();
		for (int i = 0; i < sets.size(); i++) {
			MatchRequest.SetScore s = sets.get(i);
			if (s != null && (s.a() == null) != (s.b() == null)) {
				throw new FieldValidationException("sets", "Skor set " + (i + 1) + " harus diisi untuk kedua pihak");
			}
		}
		validateSets(event, sets);
		match.setDivision(request.division().trim());
		match.setCategory(validCategory(event, request.category()));
		match.setMatchDate(request.matchDate());
		match.setStartTime(request.startTime().withSecond(0).withNano(0));
		match.setCourt(validCourt(match, event, request.court().trim()));
		match.setTitle(request.title() == null || request.title().isBlank() ? null : request.title().trim());
		match.setTeamA(request.teamA().trim());
		match.setTeamB(request.teamB().trim());
		match.setSet1A(score(sets, 0, true));
		match.setSet1B(score(sets, 0, false));
		match.setSet2A(score(sets, 1, true));
		match.setSet2B(score(sets, 1, false));
		match.setSet3A(score(sets, 2, true));
		match.setSet3B(score(sets, 2, false));
		match.setShuttles(request.shuttles());
		match.setWalkover(request.walkover() == null || request.walkover().isBlank() ? null : request.walkover());
	}

	/** Gambar jadwal per tanggal (hanya tanggal yang sudah diberi gambar). */
	public List<MatchDayResponse> days(Long eventId) {
		findEvent(eventId);
		return dayRepository.findByEventIdOrderByMatchDate(eventId).stream().map(MatchDayResponse::from).toList();
	}

	/** Pasang / ganti gambar jadwal satu tanggal; gambar lama dihapus. */
	@Transactional
	public MatchDayResponse setDayImage(Long eventId, LocalDate date, MultipartFile image) {
		Event event = findEvent(eventId);
		if (date.isBefore(event.getStartDate()) || (event.getEndDate() != null && date.isAfter(event.getEndDate()))) {
			throw new FieldValidationException("image", "Tanggal harus di dalam periode event");
		}
		if (image == null || image.isEmpty()) {
			throw new FieldValidationException("image", "Pilih gambar terlebih dahulu");
		}
		String url = imageStorage.store(image, ImageStorageService.Folder.EVENTS, "image");
		EventMatchDay day = dayRepository.findByEventIdAndMatchDate(eventId, date).orElseGet(() -> {
			EventMatchDay d = new EventMatchDay();
			d.setEventId(eventId);
			d.setMatchDate(date);
			return d;
		});
		String old = day.getImageUrl();
		day.setImageUrl(url);
		dayRepository.saveAndFlush(day);
		imageStorage.delete(old);
		return MatchDayResponse.from(day);
	}

	@Transactional
	public void deleteDayImage(Long eventId, LocalDate date) {
		findEvent(eventId);
		dayRepository.findByEventIdAndMatchDate(eventId, date).ifPresent(day -> {
			dayRepository.delete(day);
			dayRepository.flush();
			imageStorage.delete(day.getImageUrl());
		});
	}


	private static Integer score(List<MatchRequest.SetScore> sets, int index, boolean sideA) {
		if (index >= sets.size() || sets.get(index) == null) {
			return null;
		}
		return sideA ? sets.get(index).a() : sets.get(index).b();
	}

	/**
	 * Format 1 set: hanya kolom pertama. Format 3 set: set 2 setelah set 1, set 3 hanya jika 1-1.
	 * Satu set tidak boleh berakhir seri.
	 */
	private static void validateSets(Event event, List<MatchRequest.SetScore> sets) {
		int[] winner = new int[3]; // 0 = belum diisi, 1 = tim 1, 2 = tim 2
		for (int i = 0; i < 3; i++) {
			Integer a = score(sets, i, true);
			Integer b = score(sets, i, false);
			if (a == null || b == null) continue;
			if (a.equals(b)) {
				throw new FieldValidationException("sets", (event.getScoreSets() == 1 ? "Skor" : "Skor set " + (i + 1)) + " tidak boleh seri");
			}
			winner[i] = a > b ? 1 : 2;
		}
		if (event.getScoreSets() == 1) {
			if (winner[1] != 0 || winner[2] != 0) {
				throw new FieldValidationException("sets", "Event ini memakai format 1 set: isi skor di kolom pertama saja");
			}
			return;
		}
		if (winner[1] != 0 && winner[0] == 0) {
			throw new FieldValidationException("sets", "Isi skor set 1 sebelum set 2");
		}
		if (winner[2] != 0 && (winner[0] == 0 || winner[1] == 0 || winner[0] == winner[1])) {
			throw new FieldValidationException("sets", "Set 3 hanya diisi jika skor set 1 dan 2 seri 1-1");
		}
	}

	/**
	 * Lapangan harus "Lapangan 1 ... N" sesuai jumlah lapangan event. Pertandingan lama boleh tetap memakai
	 * lapangannya yang sekarang walau di luar jumlah itu, agar data lama tidak terkunci saat diedit.
	 */
	private static String validCourt(EventMatch match, Event event, String court) {
		for (int i = 1; i <= event.getCourtCount(); i++) {
			if (court.equals("Lapangan " + i)) return court;
		}
		if (court.equals(match.getCourt())) return court;
		throw new FieldValidationException("court", "Pilih lapangan 1 sampai " + event.getCourtCount());
	}

	private Event findEvent(Long id) {
		return eventRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Event tidak ditemukan"));
	}

	private EventMatch findMatch(Long eventId, Long matchId) {
		return matchRepository.findById(matchId)
				.filter(m -> m.getEvent().getId().equals(eventId))
				.orElseThrow(() -> new ResourceNotFoundException("Pertandingan tidak ditemukan"));
	}
}
