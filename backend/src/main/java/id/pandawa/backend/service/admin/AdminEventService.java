package id.pandawa.backend.service.admin;

import java.util.Arrays;
import id.pandawa.backend.model.CompetitionCategories;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.admin.AdminContentDtos.EventDetail;
import id.pandawa.backend.dto.admin.AdminContentDtos.EventRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.RegistrationRow;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddGuestRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddRegistrationsRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddRegistrationsResult;
import id.pandawa.backend.dto.admin.AdminContentDtos.RegistrationCandidate;
import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.service.ActivityLogger;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.stream.Collectors;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Event;
import id.pandawa.backend.model.EventRegistration;
import id.pandawa.backend.model.EventMatchDay;
import id.pandawa.backend.repository.EventMatchDayRepository;
import id.pandawa.backend.repository.EventMatchRepository;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.service.ImageStorageService;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminEventService {

	private static final DateTimeFormatter CSV_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Asia/Jakarta"));

	private final EventRepository eventRepository;
	private final EventRegistrationRepository registrationRepository;
	private final ImageStorageService imageStorage;
	private final NotificationService notificationService;
	private final EventMatchDayRepository matchDayRepository;
	private final EventMatchRepository matchRepository;
	private final MemberRepository memberRepository;
	private final ActivityLogger activity;

	public Page<EventDetail> search(String q, Pageable pageable) {
		Page<Event> events = eventRepository.findByTitleContainingIgnoreCase(q == null ? "" : q.trim(), pageable);
		Map<Long, Long> counts = new HashMap<>();
		if (!events.isEmpty()) {
			for (Object[] row : registrationRepository.countByEventIds(events.map(Event::getId).toList())) {
				counts.put((Long) row[0], (Long) row[1]);
			}
		}
		return events.map(e -> EventDetail.from(e, counts.getOrDefault(e.getId(), 0L)));
	}

	public EventDetail detail(Long id) {
		Event event = find(id);
		return EventDetail.from(event, registrationRepository.findForAdmin(id).size());
	}

	@Transactional
	public EventDetail create(EventRequest request, MultipartFile image) {
		Event event = new Event();
		apply(event, request);
		if (image != null && !image.isEmpty()) {
			event.setImageUrl(imageStorage.store(image, ImageStorageService.Folder.EVENTS, "image"));
		}
		Event saved = eventRepository.save(event);
		notificationService.eventCreated(saved);
		return EventDetail.from(saved, 0);
	}

	@Transactional
	public EventDetail update(Long id, EventRequest request, MultipartFile image) {
		Event event = find(id);
		apply(event, request);
		String oldImage = event.getImageUrl();
		if (image != null && !image.isEmpty()) {
			event.setImageUrl(imageStorage.store(image, ImageStorageService.Folder.EVENTS, "image"));
			imageStorage.delete(oldImage);
		} else if (request.removeImage()) {
			event.setImageUrl(null);
			imageStorage.delete(oldImage);
		}
		return EventDetail.from(event, registrationRepository.findForAdmin(id).size());
	}

	/** Hapus event beserta seluruh pendaftarnya (ON DELETE CASCADE) dan gambarnya. */
	@Transactional
	public void delete(Long id) {
		Event event = find(id);
		String image = event.getImageUrl();
		List<String> dayImages = matchDayRepository.findByEventIdOrderByMatchDate(id).stream().map(EventMatchDay::getImageUrl).toList();
		eventRepository.delete(event);
		eventRepository.flush();
		imageStorage.delete(image);
		dayImages.forEach(imageStorage::delete);
	}

	public List<RegistrationRow> registrations(Long id) {
		find(id);
		return registrationRepository.findForAdmin(id).stream().map(RegistrationRow::from).toList();
	}

	/** Calon peserta untuk popup "Tambah Peserta": semua member aktif, ditandai yang sudah terdaftar di kategori ini. */
	public List<RegistrationCandidate> candidates(Long eventId, String category) {
		Event event = find(eventId);
		String cat = validCategory(event, category);
		Set<Long> registered = registrationRepository.findForAdmin(eventId).stream()
				.filter(r -> r.getCompetitionCategory().equals(cat) && !r.isGuest())
				.map(r -> r.getMember().getId()).collect(Collectors.toSet());
		return memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE)).stream()
				.sorted(Comparator.comparing(Member::getFullName, String.CASE_INSENSITIVE_ORDER))
				.map(m -> new RegistrationCandidate(m.getId(), m.getFullName(), m.getMemberNumber(), m.getPhotoUrl(), m.getCategory(),
						registered.contains(m.getId())))
				.toList();
	}

	/**
	 * Admin mendaftarkan member secara manual (boleh walau pendaftaran ditutup). Hanya member aktif;
	 * yang sudah terdaftar di kategori yang sama dilewati. Data kontak diambil dari profil member.
	 */
	@Transactional
	public AddRegistrationsResult addRegistrations(Long eventId, AddRegistrationsRequest request) {
		Event event = find(eventId);
		String cat = validCategory(event, request.competitionCategory());
		int added = 0;
		int skipped = 0;
		for (Long memberId : new LinkedHashSet<>(request.memberIds())) {
			Member m = memberRepository.findById(memberId).orElse(null);
			if (m == null || m.getStatus() != MemberStatus.ACTIVE
					|| registrationRepository.existsByEventIdAndMemberIdAndCompetitionCategory(eventId, memberId, cat)) {
				skipped++;
				continue;
			}
			EventRegistration r = new EventRegistration();
			r.setEvent(event);
			r.setMember(m);
			r.setCompetitionCategory(cat);
			r.setFullName(m.getFullName());
			r.setPhone(m.getPhone() == null || m.getPhone().isBlank() ? "-" : m.getPhone());
			r.setEmail(m.getEmail());
			registrationRepository.save(r);
			activity.log(m.getId(), ActivityCategory.EVENT, "Didaftarkan admin ke event", event.getTitle() + " · " + cat);
			added++;
		}
		registrationRepository.flush();
		return new AddRegistrationsResult(added, skipped);
	}

	/** Admin mendaftarkan peserta non-member (tanpa akun); nama yang sama di kategori yang sama ditolak. */
	@Transactional
	public RegistrationRow addGuest(Long eventId, AddGuestRequest request) {
		Event event = find(eventId);
		String cat = validCategory(event, request.competitionCategory());
		String name = request.fullName().trim().replaceAll("\\s+", " ");
		boolean duplicate = registrationRepository.findForAdmin(eventId).stream()
				.anyMatch(r -> r.getCompetitionCategory().equals(cat) && r.getFullName().equalsIgnoreCase(name));
		if (duplicate) {
			throw new FieldValidationException("fullName", "\"" + name + "\" sudah terdaftar di kategori " + cat);
		}
		EventRegistration r = new EventRegistration();
		r.setEvent(event);
		r.setCompetitionCategory(cat);
		r.setFullName(name);
		r.setPhone(request.phone() == null || request.phone().isBlank() ? "-" : request.phone().trim());
		r.setClub(request.club() == null || request.club().isBlank() ? null : request.club().trim());
		return RegistrationRow.from(registrationRepository.saveAndFlush(r));
	}

	private static String validCategory(Event event, String category) {
		String cat = category == null ? "" : category.trim();
		if (!EventResponse.competitionOptions(event).contains(cat)) {
			throw new FieldValidationException("competitionCategory", "Kategori pertandingan tidak tersedia untuk event ini");
		}
		return cat;
	}

	@Transactional
	public void removeRegistration(Long eventId, Long registrationId) {
		EventRegistration registration = registrationRepository.findByIdAndEventId(registrationId, eventId)
				.orElseThrow(() -> new ResourceNotFoundException("Pendaftaran tidak ditemukan"));
		registrationRepository.delete(registration);
	}

	/** Daftar peserta dalam format CSV (bisa dibuka di Excel / Google Sheets). */
	public String registrationsCsv(Long id) {
		StringBuilder csv = new StringBuilder("No,Nama,No. Member,Kategori,No. HP,Email,Asal Klub,Waktu Daftar\n");
		int no = 1;
		for (EventRegistration r : registrationRepository.findForAdmin(find(id).getId())) {
			csv.append(no++).append(',')
					.append(cell(r.getFullName())).append(',')
					.append(cell(r.isGuest() ? "Non-member" : r.getMember().getMemberNumber())).append(',')
					.append(cell(r.getCompetitionCategory())).append(',')
					.append(cell(r.getPhone())).append(',')
					.append(cell(r.getEmail())).append(',')
					.append(cell(r.getClub())).append(',')
					.append(cell(CSV_TIME.format(r.getCreatedAt()))).append('\n');
		}
		return csv.toString();
	}

	/**
	 * "Ganda Putra, Tunggal Putra" -> kategori baku dengan urutan tetap; kosong = null.
	 * Kategori di luar daftar baku ditolak supaya pasangan ganda & jadwal konsisten.
	 */
	static String normalizeCategories(String raw) {
		if (raw == null || raw.isBlank()) return null;
		Set<String> chosen = Arrays.stream(raw.split(",")).map(String::trim).filter(s -> !s.isEmpty())
				.collect(Collectors.toCollection(LinkedHashSet::new));
		for (String c : chosen) {
			if (!CompetitionCategories.ALL.contains(c)) {
				throw new FieldValidationException("competitionTypes",
						"Kategori \"" + c + "\" tidak tersedia. Pilih dari: " + String.join(", ", CompetitionCategories.ALL));
			}
		}
		return CompetitionCategories.ALL.stream().filter(chosen::contains).collect(Collectors.joining(", "));
	}

	public String csvFileName(Long id) {
		return "peserta-" + find(id).getTitle().toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "") + ".csv";
	}

	private void apply(Event event, EventRequest request) {
		if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
			throw new FieldValidationException("endDate", "Tanggal selesai tidak boleh sebelum tanggal mulai");
		}
		event.setTitle(request.title().trim());
		event.setCategory(request.category().trim());
		event.setStartDate(request.startDate());
		event.setEndDate(request.endDate());
		event.setLocation(request.location().trim());
		event.setDescription(blankToNull(request.description()));
		event.setCompetitionTypes(normalizeCategories(request.competitionTypes()));
		event.setRegistrationOpen(request.registrationOpen());
		event.setCourtCount(request.courtCount());
		int scoreSets = request.scoreSets() == null ? 3 : request.scoreSets();
		if (scoreSets != 1 && scoreSets != 3) {
			throw new FieldValidationException("scoreSets", "Format skor tidak valid");
		}
		if (scoreSets == 1 && event.getScoreSets() != 1 && event.getId() != null && matchRepository.usesMultipleSets(event.getId())) {
			throw new FieldValidationException("scoreSets",
					"Masih ada pertandingan dengan skor set 2 / 3. Kosongkan dulu sebelum mengubah ke format 1 set");
		}
		event.setScoreSets(scoreSets);
	}

	private Event find(Long id) {
		return eventRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Event tidak ditemukan"));
	}

	/** Isi sel CSV: dikutip, kutip ganda di-escape, dan rumus Excel (=,+,-,@) dinetralkan. */
	private static String cell(String value) {
		if (value == null) return "";
		// Cegah rumus Excel/Sheets (CSV injection): sel yang diawali = + - @ tab atau CR diberi tanda petik
		String v = value.matches("(?s)^[=+\\-@\t\r].*") ? "'" + value : value;
		return '"' + v.replace("\"", "\"\"") + '"';
	}

	private static String blankToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
