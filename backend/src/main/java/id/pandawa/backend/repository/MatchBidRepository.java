package id.pandawa.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.MatchBid;

public interface MatchBidRepository extends JpaRepository<MatchBid, Long> {

	@Query("select distinct b from MatchBid b join fetch b.creator left join fetch b.joins j left join fetch j.member where b.match.id = :matchId order by b.createdAt desc")
	List<MatchBid> findByMatch(@Param("matchId") Long matchId);
}
