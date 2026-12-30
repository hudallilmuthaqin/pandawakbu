package id.pandawa.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.Sponsor;

public interface SponsorRepository extends JpaRepository<Sponsor, Long> {

	List<Sponsor> findByActiveTrueOrderBySortOrderAscNameAsc();

	List<Sponsor> findAllByOrderBySortOrderAscNameAsc();
}
