package id.pandawa.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.OrgPosition;

public interface OrgPositionRepository extends JpaRepository<OrgPosition, Long> {

	/** Periode terbaru, mis. "2026 - 2029" (urutan teks cocok karena diawali tahun). */
	@Query("select max(p.period) from OrgPosition p")
	Optional<String> findLatestPeriod();

	List<OrgPosition> findByPeriodOrderByRowNoAscColNoAsc(String period);

	@Query("select distinct p.period from OrgPosition p order by p.period desc")
	List<String> findPeriods();

	@Query("""
			select count(p) > 0 from OrgPosition p
			where p.period = :period and p.rowNo = :rowNo and p.colNo = :colNo and (:id is null or p.id <> :id)
			""")
	boolean slotTaken(@Param("period") String period, @Param("rowNo") int rowNo, @Param("colNo") int colNo, @Param("id") Long id);
}
