package id.pandawa.backend.push;

import java.util.Map;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.push.PushService.PushMessage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;

/** Langganan notifikasi di layar HP (Web Push) untuk member yang sedang login. */
@RestController
@RequestMapping("/api/push")
@RequiredArgsConstructor
public class PushController {

	public record Keys(@NotBlank @Size(max = 200) String p256dh, @NotBlank @Size(max = 100) String auth) {
	}

	public record SubscribeRequest(@NotBlank @Size(max = 1000) String endpoint, @NotNull @Valid Keys keys) {
	}

	public record UnsubscribeRequest(@NotBlank @Size(max = 1000) String endpoint) {
	}

	private final PushService pushService;

	@GetMapping("/public-key")
	public Map<String, String> publicKey() {
		return Map.of("publicKey", pushService.publicKey());
	}

	@PostMapping("/subscriptions")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void subscribe(@Valid @RequestBody SubscribeRequest request, @AuthenticationPrincipal Jwt jwt,
			@RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String userAgent) {
		pushService.subscribe(Long.valueOf(jwt.getSubject()), request.endpoint(), request.keys().p256dh(), request.keys().auth(), userAgent);
	}

	@PostMapping("/subscriptions/remove")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void unsubscribe(@Valid @RequestBody UnsubscribeRequest request, @AuthenticationPrincipal Jwt jwt) {
		pushService.unsubscribe(Long.valueOf(jwt.getSubject()), request.endpoint());
	}

	/** Kirim notifikasi uji ke semua perangkat member ini. */
	@PostMapping("/test")
	public Map<String, Integer> test(@AuthenticationPrincipal Jwt jwt) {
		int sent = pushService.sendNow(new PushMessage(Long.valueOf(jwt.getSubject()), "Notifikasi aktif ✅",
				"Notifikasi PB. Pandawa akan muncul seperti ini di layar HP Anda.", "/notifikasi", "TEST"));
		return Map.of("sent", sent);
	}
}
