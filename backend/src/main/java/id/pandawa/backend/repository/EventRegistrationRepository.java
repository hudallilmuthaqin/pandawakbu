package id.pandawa.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.EventRegistration;
import id.pandawa.backend.model.Member;

public interface EventRegistrationRepository extends JpaRepository<EventRegistration, Long> {

	boolean existsByEventIdAndMemberIdAndCompetitionCategory(Long eventId, Long memberId, String competitionCategory);

	/** Peserta sebuah event beserta data member-nya (untuk foto), urut dari yang mendaftar duluan. */
	@Query("select r from EventRegistration r left join fetch r.member where r.event.id = :eventId order by r.createdAt")
	List<EventRegistration> findParticipants(@Param("eventId") Long eventId);

	/** [eventId, jumlah pendaftaran] untuk beberapa event sekaligus. */
	@Query("select r.event.id, count(r) from EventRegistration r where r.event.id in :eventIds group by r.event.id")
	List<Object[]> countByEventIds(@Param("eventIds") Collection<Long> eventIds);

	/** [eventId, kategori] yang sudah didaftari seorang member pada beberapa event. */
	@Query("""
			select r.event.id, r.competitionCategory from EventRegistration r
			where r.member.id = :memberId and r.event.id in :eventIds
			order by r.createdAt
			""")
	List<Object[]> findMemberCategories(@Param("memberId") Long memberId, @Param("eventIds") Collection<Long> eventIds);

	Optional<EventRegistration> findByIdAndEventIdAndMemberId(Long id, Long eventId, Long memberId);

	long countByMemberId(Long memberId);

	/** Member yang terdaftar di event (sekali per member walau ikut beberapa kategori). */
	@Query("select distinct r.member from EventRegistration r where r.event.id = :eventId")
	List<Member> findDistinctMembers(@Param("eventId") Long eventId);

	/** Panel admin: semua pendaftar sebuah event beserta data member. */
	@Query("select r from EventRegistration r left join fetch r.member where r.event.id = :eventId order by r.competitionCategory, r.createdAt")
	List<EventRegistration> findForAdmin(@Param("eventId") Long eventId);

	Optional<EventRegistration> findByIdAndEventId(Long id, Long eventId);
}
