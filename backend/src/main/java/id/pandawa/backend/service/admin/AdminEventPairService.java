package id.pandawa.backend.service.admin;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.admin.AdminContentDtos.PairRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PairResponse;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.CompetitionCategories;
import id.pandawa.backend.model.EventPair;
import id.pandawa.backend.model.EventRegistration;
import id.pandawa.backend.repository.EventPairRepository;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.EventRepository;
import lombok.RequiredArgsConstructor;

/** Panel admin: menyusun pasangan ganda dari peserta terdaftar sebuah event. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminEventPairService {

	private final EventRepository eventRepository;
	private final EventRegistrationRepository registrationRepository;
	private final EventPairRepository pairRepository;

	public List<PairResponse> pairs(Long eventId) {
		requireEvent(eventId);
		return pairRepository.findForEvent(eventId).stream().map(PairResponse::from).toList();
	}

	@Transactional
	public PairResponse create(Long eventId, PairRequest request) {
		requireEvent(eventId);
		if (request.registrationAId().equals(request.registrationBId())) {
			throw new FieldValidationException("registrationBId", "Pilih dua pemain yang berbeda");
		}
		EventRegistration a = registration(eventId, request.registrationAId());
		EventRegistration b = registration(eventId, request.registrationBId());
		String category = a.getCompetitionCategory();
		if (!CompetitionCategories.isDoubles(category)) {
			throw new FieldValidationException("registrationAId", "Pasangan hanya untuk kategori ganda");
		}
		if (!category.equals(b.getCompetitionCategory())) {
			throw new FieldValidationException("registrationBId", "Kedua pemain harus dari kategori yang sama");
		}
		if (a.getMember().getId().equals(b.getMember().getId())) {
			throw new FieldValidationException("registrationBId", "Pilih dua pemain yang berbeda");
		}
		for (EventRegistration r : List.of(a, b)) {
			if (pairRepository.isPaired(r.getId())) {
				throw new FieldValidationException("registrationAId", r.getFullName() + " sudah punya pasangan di " + category);
			}
		}
		EventPair pair = new EventPair();
		pair.setEvent(a.getEvent());
		pair.setRegistrationA(a);
		pair.setRegistrationB(b);
		return PairResponse.from(pairRepository.saveAndFlush(pair));
	}

	@Transactional
	public void delete(Long eventId, Long pairId) {
		pairRepository.delete(pairRepository.findByIdAndEventId(pairId, eventId)
				.orElseThrow(() -> new ResourceNotFoundException("Pasangan tidak ditemukan")));
	}

	private void requireEvent(Long eventId) {
		if (!eventRepository.existsById(eventId)) {
			throw new ResourceNotFoundException("Event tidak ditemukan");
		}
	}

	private EventRegistration registration(Long eventId, Long registrationId) {
		return registrationRepository.findByIdAndEventId(registrationId, eventId)
				.orElseThrow(() -> new FieldValidationException("registrationAId", "Peserta tidak terdaftar di event ini"));
	}
}
