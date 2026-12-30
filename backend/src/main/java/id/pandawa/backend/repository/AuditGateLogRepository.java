package id.pandawa.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.AuditGateLog;

public interface AuditGateLogRepository extends JpaRepository<AuditGateLog, Long> {

	List<AuditGateLog> findTop20ByOrderByCreatedAtDesc();
}
