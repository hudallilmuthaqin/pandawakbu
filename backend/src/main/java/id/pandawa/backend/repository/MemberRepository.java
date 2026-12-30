package id.pandawa.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;

public interface MemberRepository extends JpaRepository<Member, Long> {

	boolean existsByEmailIgnoreCase(String email);

	boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

	Optional<Member> findByEmailIgnoreCaseOrMemberNumberIgnoreCase(String email, String memberNumber);

	Optional<Member> findByIdAndStatusNot(Long id, MemberStatus status);

	@Query("""
			select m from Member m
			where m.status <> :excludedStatus
			  and (:excludedId is null or m.id <> :excludedId)
			  and (:category is null or m.category = :category)
			  and (:gender is null or m.gender = :gender)
			  and lower(m.fullName) like lower(concat('%', :search, '%'))
			""")
	Page<Member> search(@Param("excludedStatus") MemberStatus excludedStatus,
			@Param("excludedId") Long excludedId,
			@Param("category") MemberCategory category,
			@Param("gender") Gender gender,
			@Param("search") String search,
			Pageable pageable);

	long countByStatus(MemberStatus status);


	/** Panel admin: cari nama / email / No. Member, filter status & kategori (null = semua). */
	@Query("""
			select m from Member m
			where (:status is null or m.status = :status)
			  and (:category is null or m.category = :category)
			  and (lower(m.fullName) like lower(concat('%', :q, '%'))
			       or lower(m.email) like lower(concat('%', :q, '%'))
			       or lower(coalesce(m.memberNumber, '')) like lower(concat('%', :q, '%')))
			""")
	Page<Member> adminSearch(@Param("status") MemberStatus status,
			@Param("category") MemberCategory category,
			@Param("q") String q,
			Pageable pageable);

	/** Nomor urut berikutnya untuk No. Member (sequence database, tidak pernah dobel). */
	@Query(value = "select nextval('member_number_seq')", nativeQuery = true)
	long nextMemberSequence();

	List<Member> findTop5ByStatusOrderByCreatedAtDesc(MemberStatus status);

	/** Penerima notifikasi massal (mis. event baru untuk member aktif). */
	List<Member> findByStatusIn(Collection<MemberStatus> statuses);
}
