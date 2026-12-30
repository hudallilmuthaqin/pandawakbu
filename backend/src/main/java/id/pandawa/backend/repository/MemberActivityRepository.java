package id.pandawa.backend.repository;

import java.time.Instant;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.MemberActivity;

public interface MemberActivityRepository extends JpaRepository<MemberActivity, Long> {

	List<MemberActivity> findTop500ByMemberIdAndCreatedAtAfterOrderByCreatedAtDescIdDesc(Long memberId, Instant after);

	/** Aktivitas terakhir setiap member: [member_id, title, created_at]. */
	@Query(value = """
			select distinct on (member_id) member_id, title, created_at
			from member_activity order by member_id, created_at desc, id desc
			""", nativeQuery = true)
	List<Object[]> latestPerMember();

	/** Aktivitas terakhir satu member: [title, created_at]. */
	@Query(value = "select title, created_at from member_activity where member_id = :memberId order by created_at desc, id desc limit 1",
			nativeQuery = true)
	List<Object[]> latestOf(@Param("memberId") Long memberId);

	@Query(value = "select count(*) from member_activity where member_id = :memberId and created_at > :after", nativeQuery = true)
	long countSince(@Param("memberId") Long memberId, @Param("after") Instant after);
}
