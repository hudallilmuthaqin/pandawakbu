package id.pandawa.backend.repository;

import id.pandawa.backend.model.SessionCategory;
import id.pandawa.backend.model.Gender;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.Attendance;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

	boolean existsBySessionId(Long sessionId);

	boolean existsBySessionIdAndMemberId(Long sessionId, Long memberId);

	Optional<Attendance> findByIdAndSessionId(Long id, Long sessionId);

	Optional<Attendance> findBySessionIdAndMemberId(Long sessionId, Long memberId);

	@Query("select a from Attendance a join fetch a.member where a.session.id = :sessionId order by a.attendedAt, a.id")
	List<Attendance> findBySession(@Param("sessionId") Long sessionId);

	@Query("select a from Attendance a where a.member.id = :memberId and a.session.id in :sessionIds")
	List<Attendance> findByMemberAndSessions(@Param("memberId") Long memberId, @Param("sessionIds") Collection<Long> sessionIds);

	@Query("select a from Attendance a join fetch a.member where a.session.id in :sessionIds")
	List<Attendance> findBySessions(@Param("sessionIds") Collection<Long> sessionIds);

	/** Total kehadiran member di sesi kategori tertentu (angka "Total" di aplikasi memakai LATIHAN). */
	@Query("select count(a) from Attendance a where a.member.id = :memberId and a.session.openedAt is not null and a.session.category = :category")
	long countByMember(@Param("memberId") Long memberId, @Param("category") SessionCategory category);

	/** Peserta yang sudah absen di sesi ini per jenis kelamin (kuota drilling). */
	@Query("select count(a) from Attendance a where a.session.id = :sessionId and a.member.gender = :gender")
	long countBySessionAndGender(@Param("sessionId") Long sessionId, @Param("gender") Gender gender);

	@Query("select a.session.id, count(a) from Attendance a where a.session.id in :sessionIds group by a.session.id")
	List<Object[]> countBySessions(@Param("sessionIds") Collection<Long> sessionIds);
}
