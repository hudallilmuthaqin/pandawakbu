package id.pandawa.backend.controller;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.PublicHomeResponse;
import id.pandawa.backend.service.PublicHomeService;
import lombok.RequiredArgsConstructor;

/** Endpoint tanpa login untuk halaman sambutan (story & jelajah) sebelum masuk. */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

	private final PublicHomeService publicHomeService;

	@GetMapping("/home")
	public ResponseEntity<PublicHomeResponse> home() {
		// Cache singkat agar banyak HP yang membuka aplikasi bersamaan tidak membebani server
		return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofMinutes(1)).cachePublic()).body(publicHomeService.home());
	}
}
