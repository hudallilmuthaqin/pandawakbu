package id.pandawa.backend.repository;

import java.time.LocalDate;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.News;

public interface NewsRepository extends JpaRepository<News, Long> {

	/** status: null = semua, atau ON_GOING / COMING_SOON / FINISHED dihitung dari periode terhadap hari ini. */
	@Query("""
			select n from News n
			where :status is null
			   or (:status = 'ON_GOING' and n.startDate <= :today and (n.endDate is null or n.endDate >= :today))
			   or (:status = 'COMING_SOON' and n.startDate > :today)
			   or (:status = 'FINISHED' and n.endDate is not null and n.endDate < :today)
			""")
	Page<News> search(@Param("status") String status, @Param("today") LocalDate today, Pageable pageable);

	/** Panel admin: cari judul. */
	Page<News> findByTitleContainingIgnoreCase(String title, Pageable pageable);
}
