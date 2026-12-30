package id.pandawa.backend.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.TermsResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.TermsRequest;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Terms;
import id.pandawa.backend.model.TermsKind;
import id.pandawa.backend.repository.TermsRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class TermsService {

	private final TermsRepository termsRepository;

	public TermsResponse find(TermsKind kind) {
		return TermsResponse.from(findEntity(kind));
	}

	/** Untuk panel admin: semua jenis Syarat & Ketentuan. */
	public List<TermsResponse> findAll() {
		return termsRepository.findAll().stream().sorted((a, b) -> a.getKind().compareTo(b.getKind())).map(TermsResponse::from).toList();
	}

	@Transactional
	public TermsResponse update(TermsKind kind, TermsRequest request) {
		Terms terms = findEntity(kind);
		terms.setSubtitle(request.subtitle().trim());
		terms.setIntro(request.intro().trim());
		terms.setItems(String.join("\n", request.items().stream().map(String::trim).toList()));
		terms.setAgreeText(request.agreeText().trim());
		return TermsResponse.from(termsRepository.saveAndFlush(terms));
	}

	private Terms findEntity(TermsKind kind) {
		return termsRepository.findById(kind).orElseThrow(() -> new ResourceNotFoundException("Syarat & Ketentuan tidak ditemukan"));
	}
}
