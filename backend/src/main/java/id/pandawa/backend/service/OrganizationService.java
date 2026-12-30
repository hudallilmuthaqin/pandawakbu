package id.pandawa.backend.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.OrganizationResponse;
import id.pandawa.backend.dto.OrganizationResponse.Person;
import id.pandawa.backend.dto.OrganizationResponse.Position;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.OrgHolder;
import id.pandawa.backend.model.OrgPosition;
import id.pandawa.backend.repository.OrgPositionRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OrganizationService {

	private final OrgPositionRepository orgPositionRepository;

	/** Struktur kepengurusan periode terbaru, dikelompokkan per baris bagan. */
	public OrganizationResponse findCurrent() {
		String period = orgPositionRepository.findLatestPeriod()
				.orElseThrow(() -> new ResourceNotFoundException("Struktur organisasi belum tersedia"));

		Map<Integer, List<Position>> rows = new TreeMap<>();
		for (OrgPosition p : orgPositionRepository.findByPeriodOrderByRowNoAscColNoAsc(period)) {
			List<String> holders = p.getHolders().stream().map(OrgHolder::getName).toList();
			List<Person> people = p.getHolders().stream().map(h -> new Person(h.getName(), h.getPhotoUrl())).toList();
			rows.computeIfAbsent(p.getRowNo(), k -> new ArrayList<>()).add(new Position(p.getId(), p.getTitle(), holders, people));
		}
		return new OrganizationResponse(period, List.copyOf(rows.values()));
	}
}
