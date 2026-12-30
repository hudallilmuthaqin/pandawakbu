package id.pandawa.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.EventMatch;

public interface EventMatchRepository extends JpaRepository<EventMatch, Long> {

	/** Urutan jadwal: tanggal, jam, lapangan. Dipakai juga untuk penomoran "Pertandingan N". */
	@Query("""
			select m from EventMatch m
			where m.event.id = :eventId
			order by m.matchDate, m.startTime, m.court, m.id
			""")
	List<EventMatch> findSchedule(@Param("eventId") Long eventId);

	/** Ada pertandingan yang sudah memakai set 2 / 3 (tidak bisa diubah ke format 1 set). */
	@Query("""
			select count(m) > 0 from EventMatch m
			where m.event.id = :eventId and (m.set2A is not null or m.set3A is not null)
			""")
	boolean usesMultipleSets(@Param("eventId") Long eventId);
}
