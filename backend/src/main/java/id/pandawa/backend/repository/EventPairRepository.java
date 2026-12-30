package id.pandawa.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.EventPair;

public interface EventPairRepository extends JpaRepository<EventPair, Long> {

	@Query("""
			select p from EventPair p
			join fetch p.registrationA a join fetch a.member
			join fetch p.registrationB b join fetch b.member
			where p.event.id = :eventId order by p.createdAt
			""")
	List<EventPair> findForEvent(@Param("eventId") Long eventId);

	Optional<EventPair> findByIdAndEventId(Long id, Long eventId);

	/** Pendaftaran ini sudah masuk pasangan lain (sebagai A atau B). */
	@Query("select count(p) > 0 from EventPair p where p.registrationA.id = :registrationId or p.registrationB.id = :registrationId")
	boolean isPaired(@Param("registrationId") Long registrationId);
}
