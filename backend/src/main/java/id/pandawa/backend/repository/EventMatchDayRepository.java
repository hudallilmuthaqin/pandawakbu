package id.pandawa.backend.repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.EventMatchDay;

public interface EventMatchDayRepository extends JpaRepository<EventMatchDay, Long> {

	List<EventMatchDay> findByEventIdOrderByMatchDate(Long eventId);

	Optional<EventMatchDay> findByEventIdAndMatchDate(Long eventId, LocalDate matchDate);
}
