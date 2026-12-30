package id.pandawa.backend.controller;

import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.NotificationResponse;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

/** Notifikasi milik member yang sedang login (lonceng di beranda). */
@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

	private final NotificationService notificationService;

	@GetMapping
	public Page<NotificationResponse> list(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(defaultValue = "0") int page,
			@RequestParam(defaultValue = "20") int size) {
		return notificationService.list(memberId(jwt), Math.max(page, 0), Math.clamp(size, 1, 50));
	}

	/** Angka di lonceng beranda. */
	@GetMapping("/unread-count")
	public Map<String, Long> unreadCount(@AuthenticationPrincipal Jwt jwt) {
		return Map.of("count", notificationService.unreadCount(memberId(jwt)));
	}

	@PostMapping("/{id}/read")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void markRead(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
		notificationService.markRead(memberId(jwt), id);
	}

	@PostMapping("/read-all")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void markAllRead(@AuthenticationPrincipal Jwt jwt) {
		notificationService.markAllRead(memberId(jwt));
	}

	private static Long memberId(Jwt jwt) {
		return Long.valueOf(jwt.getSubject());
	}
}
