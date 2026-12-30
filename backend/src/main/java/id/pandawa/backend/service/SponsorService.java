package id.pandawa.backend.service;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.SponsorResponse;
import id.pandawa.backend.repository.SponsorRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SponsorService {

	private final SponsorRepository sponsorRepository;

	public List<SponsorResponse> findActive() {
		return sponsorRepository.findByActiveTrueOrderBySortOrderAscNameAsc().stream()
				.map(SponsorResponse::from)
				.toList();
	}
}
