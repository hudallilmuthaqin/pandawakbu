package id.pandawa.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.TrainingSchedule;

public interface TrainingScheduleRepository extends JpaRepository<TrainingSchedule, Long> {

	List<TrainingSchedule> findAllByOrderByIdAsc();

	List<TrainingSchedule> findByActiveTrueOrderByIdAsc();
}
