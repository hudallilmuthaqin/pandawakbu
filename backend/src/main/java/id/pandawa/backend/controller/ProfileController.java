package id.pandawa.backend.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestBody;
import id.pandawa.backend.dto.ChangePasswordRequest;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.security.AuthCookies;
import id.pandawa.backend.security.TokenService;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.UpdateProfileRequest;
import id.pandawa.backend.service.ProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {

	private final ProfileService profileService;
	private final TokenService tokenService;
	private final AuthCookies authCookies;

	/** Halaman "Edit Profil" (multipart): bagian "data" berisi JSON, bagian "photo" (opsional) foto baru. */
	@PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public MemberResponse update(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestPart("data") UpdateProfileRequest request,
			@RequestPart(value = "photo", required = false) MultipartFile photo) {
		return profileService.update(Long.valueOf(jwt.getSubject()), request, photo);
	}

	/**
	 * Halaman "Ubah Password". Sesi di perangkat lain berakhir; perangkat ini langsung mendapat cookie baru.
	 */
	@PutMapping("/password")
	public ResponseEntity<Void> changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ChangePasswordRequest request) {
		Member member = profileService.changePassword(Long.valueOf(jwt.getSubject()), request);
		String token = tokenService.issue(member);
		return ResponseEntity.noContent()
				.header(HttpHeaders.SET_COOKIE, authCookies.create(token).toString())
				.build();
	}
}
