package id.pandawa.backend.dto;

import java.time.Instant;

import id.pandawa.backend.model.Notification;
import id.pandawa.backend.model.NotificationType;

/** Satu item di daftar notifikasi member. */
public record NotificationResponse(Long id, NotificationType type, String title, String body, String link, boolean read, Instant createdAt) {

	public static NotificationResponse from(Notification n) {
		return new NotificationResponse(n.getId(), n.getType(), n.getTitle(), n.getBody(), n.getLink(), n.getReadAt() != null, n.getCreatedAt());
	}
}
