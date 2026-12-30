package id.pandawa.backend.repository;

import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import id.pandawa.backend.model.SessionCategory;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.AttendanceSession;

public interface AttendanceSessionRepository extends JpaRepository<AttendanceSession, Long> {

	Page<AttendanceSession> findAllByOrderBySessionDateDescOpenTimeDescIdDesc(Pageable pageable);

	boolean existsBySessionDate(LocalDate sessionDate);

	/** Ada sesi hari itu yang belum diakhiri (sesi yang sudah diakhiri tidak menghalangi sesi baru). */
	boolean existsBySessionDateAndEndedAtIsNull(LocalDate sessionDate);

	/** Satu sesi per kategori per hari (Latihan & Drilling boleh di hari yang sama). */
	boolean existsBySessionDateAndCategoryAndEndedAtIsNull(LocalDate sessionDate, SessionCategory category);

	List<AttendanceSession> findBySessionDateAndCategoryAndEndedAtIsNull(LocalDate sessionDate, SessionCategory category);

	/** Kunci baris sesi saat absen supaya kuota drilling tidak terlewati karena absen bersamaan. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("select s from AttendanceSession s where s.id = :id")
	Optional<AttendanceSession> findForUpdate(@Param("id") Long id);

	boolean existsByContinuedFromId(Long continuedFromId);

	/** Sesi lanjutan dari sesi-sesi ini (untuk label "Dilanjutkan ke ..."). */
	List<AttendanceSession> findByContinuedFromIdIn(Collection<Long> ids);

	/** Jadwal latihan berikutnya untuk halaman sambutan: hari ini ke depan yang belum ditutup dan sudah waktunya publish. */
	@Query("""
			select s from AttendanceSession s
			where s.closedAt is null and s.sessionDate >= :today and (s.publishAt is null or s.publishAt <= :now)
			order by s.sessionDate, s.openTime
			""")
	List<AttendanceSession> findUpcoming(@Param("today") LocalDate today, @Param("now") Instant now, Pageable pageable);

	/**
	 * Sesi yang akan datang untuk halaman Absensi member: sudah dipublish, belum diakhiri,
	 * hari ini yang belum dibuka atau tanggal berikutnya.
	 */
	@Query("""
			select s from AttendanceSession s
			where s.endedAt is null and (s.publishAt is null or s.publishAt <= :now)
			and ((s.sessionDate = :today and (s.openedAt is null or s.openAt > :now)) or s.sessionDate > :today)
			order by s.sessionDate, s.openTime
			""")
	List<AttendanceSession> findUpcomingForMembers(@Param("today") LocalDate today, @Param("now") Instant now, Pageable pageable);

	/** Sesi yang sedang dibuka. */
	@Query("select s from AttendanceSession s where s.openedAt is not null and s.closedAt is null order by s.sessionDate, s.openTime")
	List<AttendanceSession> findOpen();

	/** Sesi yang sudah waktunya dibuka otomatis. */
	@Query("select s from AttendanceSession s where s.openedAt is null and s.closedAt is null and s.openAt <= :now")
	List<AttendanceSession> findDueToOpen(@Param("now") Instant now);

	/** Sesi terbuka yang sudah waktunya ditutup otomatis. */
	@Query("select s from AttendanceSession s where s.openedAt is not null and s.closedAt is null and s.autoCloseAt <= :now")
	List<AttendanceSession> findDueToClose(@Param("now") Instant now);

	/** Sesi yang pernah dibuka dalam rentang tanggal (dasar hitungan rekap). */
	@Query("""
			select s from AttendanceSession s
			where s.openedAt is not null and s.sessionDate between :from and :to
			order by s.sessionDate desc, s.openTime desc
			""")
	List<AttendanceSession> findHeldBetween(@Param("from") LocalDate from, @Param("to") LocalDate to);

	/** Sesi yang pernah dibuka sejak tanggal tertentu (riwayat member). */
	@Query("""
			select s from AttendanceSession s
			where s.openedAt is not null and s.sessionDate >= :from
			order by s.sessionDate desc, s.openTime desc
			""")
	List<AttendanceSession> findHeldSince(@Param("from") LocalDate from);
}
