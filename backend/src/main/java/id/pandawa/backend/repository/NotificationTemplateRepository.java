package id.pandawa.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.NotificationTemplate;
import id.pandawa.backend.model.NotificationType;

public interface NotificationTemplateRepository extends JpaRepository<NotificationTemplate, NotificationType> {
}
