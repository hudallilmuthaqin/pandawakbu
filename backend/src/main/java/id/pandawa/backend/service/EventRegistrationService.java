package id.pandawa.backend.service;

import java.time.LocalDate;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.EventRegistrationRequest;
import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.dto.ParticipantResponse;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Event;
import id.pandawa.backend.model.EventRegistration;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EventRegistrationService {

	private final EventRepository eventRepository;
	private final MemberRepository memberRepository;
	private final EventRegistrationRepository registrationRepository;
	private final ActivityLogger activity;

	/** Daftar peserta di halaman Detail Event. */
	public List<ParticipantResponse> findParticipants(Long eventId, Long viewerId) {
		if (!eventRepository.existsById(eventId)) {
			throw new ResourceNotFoundException("Event tidak ditemukan");
		}
		return registrationRepository.findParticipants(eventId).stream()
				.map(r -> ParticipantResponse.from(r, viewerId))
				.toList();
	}

	@Transactional
	public ParticipantResponse register(Long eventId, Long memberId, EventRegistrationRequest request) {
		Event event = eventRepository.findById(eventId)
				.orElseThrow(() -> new ResourceNotFoundException("Event tidak ditemukan"));
		if (!EventResponse.isRegistrationAvailable(event, LocalDate.now(EventService.JAKARTA))) {
			throw new ConflictException("Pendaftaran event ini sudah ditutup");
		}

		String category = request.competitionCategory().trim();
		if (!EventResponse.competitionOptions(event).contains(category)) {
			throw new FieldValidationException("competitionCategory", "Kategori pertandingan tidak tersedia untuk event ini");
		}
		if (registrationRepository.existsByEventIdAndMemberIdAndCompetitionCategory(eventId, memberId, category)) {
			throw new ConflictException("Anda sudah terdaftar di kategori " + category);
		}

		Member member = memberRepository.findById(memberId)
				.orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		// Lapisan kedua (selain hak akses token): hanya member yang sudah disetujui admin yang bisa mendaftar event
		if (member.getStatus() != MemberStatus.ACTIVE) throw new ForbiddenException("Akun Anda belum disetujui pengurus. Fitur ini hanya untuk member aktif.");

		EventRegistration registration = new EventRegistration();
		registration.setEvent(event);
		registration.setMember(member);
		registration.setCompetitionCategory(category);
		// Nama peserta selalu nama member yang mendaftar, tidak bisa diisi nama orang lain
		registration.setFullName(member.getFullName());
		registration.setPhone(request.phone().trim());
		String club = request.club() == null ? "" : request.club().trim();
		registration.setClub(club.isEmpty() ? null : club);
		registration.setEmail(request.email().trim().toLowerCase());

		EventRegistration saved = registrationRepository.save(registration);
		activity.log(memberId, ActivityCategory.EVENT, "Daftar event", event.getTitle() + " · " + category);
		return ParticipantResponse.from(saved, memberId);
	}

	/** Member membatalkan pendaftarannya sendiri selama event belum selesai. */
	@Transactional
	public void cancel(Long eventId, Long registrationId, Long memberId) {
		EventRegistration registration = registrationRepository.findByIdAndEventIdAndMemberId(registrationId, eventId, memberId)
				.orElseThrow(() -> new ResourceNotFoundException("Pendaftaran tidak ditemukan"));
		LocalDate end = registration.getEvent().getEndDate();
		if (end != null && end.isBefore(LocalDate.now(EventService.JAKARTA))) {
			throw new ConflictException("Event sudah selesai, pendaftaran tidak dapat dibatalkan");
		}
		registrationRepository.delete(registration);
		activity.log(memberId, ActivityCategory.EVENT, "Batal daftar event",
				registration.getEvent().getTitle() + " · " + registration.getCompetitionCategory());
	}
}
