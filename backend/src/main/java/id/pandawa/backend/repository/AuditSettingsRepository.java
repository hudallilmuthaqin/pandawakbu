package id.pandawa.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.AuditSettings;

public interface AuditSettingsRepository extends JpaRepository<AuditSettings, Short> {
}
