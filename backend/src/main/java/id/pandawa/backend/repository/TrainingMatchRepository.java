package id.pandawa.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.TrainingMatch;

public interface TrainingMatchRepository extends JpaRepository<TrainingMatch, Long> {

	@Query("select m from TrainingMatch m where m.session.id = :sessionId order by m.id")
	List<TrainingMatch> findBySession(@Param("sessionId") Long sessionId);

	@Query("select m from TrainingMatch m where m.session.id in :sessionIds order by m.id")
	List<TrainingMatch> findBySessions(@Param("sessionIds") Collection<Long> sessionIds);

	Optional<TrainingMatch> findByIdAndSessionId(Long id, Long sessionId);

	/** Match yang diikuti member di sesi-sesi tertentu. */
	@Query("""
			select distinct m from TrainingMatch m join m.players p
			where p.memberId = :memberId and m.session.id in :sessionIds
			order by m.id
			""")
	List<TrainingMatch> findByMemberAndSessions(@Param("memberId") Long memberId, @Param("sessionIds") Collection<Long> sessionIds);
}
