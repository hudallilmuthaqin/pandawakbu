package id.pandawa.backend.repository;

import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.Event;

public interface EventRepository extends JpaRepository<Event, Long> {

	/** Event yang belum selesai, urut dari yang paling dekat. */
	/** Event berjalan / akan datang: belum lewat tanggal selesai, atau tanpa tanggal selesai. */
	@Query("select e from Event e where e.endDate is null or e.endDate >= :date order by e.startDate asc")
	List<Event> findByEndDateGreaterThanEqualOrderByStartDateAsc(@Param("date") LocalDate date, Pageable pageable);

	/** Event yang dimulai pada tanggal ini (notifikasi "event dimulai"). */
	List<Event> findByStartDate(LocalDate date);

	/** Halaman "Event" tab Akan Datang (termasuk yang sedang berlangsung). */
	@Query(value = "select e from Event e where e.endDate is null or e.endDate >= :date",
			countQuery = "select count(e) from Event e where e.endDate is null or e.endDate >= :date")
	Page<Event> findByEndDateGreaterThanEqual(@Param("date") LocalDate date, Pageable pageable);

	/** Halaman "Event" tab Selesai. */
	Page<Event> findByEndDateLessThan(LocalDate date, Pageable pageable);

	@Query("select count(e) from Event e where e.endDate is null or e.endDate >= :date")
	long countByEndDateGreaterThanEqual(@Param("date") LocalDate date);

	/** Panel admin: cari judul. */
	Page<Event> findByTitleContainingIgnoreCase(String title, Pageable pageable);
}
