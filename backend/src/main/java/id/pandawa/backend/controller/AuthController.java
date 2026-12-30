package id.pandawa.backend.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.LoginRequest;
import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.RegisterRequest;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.security.AccountTokenConverter;
import id.pandawa.backend.security.AuthCookies;
import id.pandawa.backend.security.SessionTokens;
import id.pandawa.backend.security.TokenService;
import id.pandawa.backend.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

	private final AuthService authService;
	private final TokenService tokenService;
	private final AuthCookies authCookies;
	private final SessionTokens sessionTokens;

	/**
	 * Form "Registrasi Member" (multipart): bagian "data" berisi JSON form, bagian "photo" berisi foto profil.
	 * Member baru berstatus PENDING dan belum punya kategori sampai disetujui pengurus.
	 */
	@PostMapping(value = "/register", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public MemberResponse register(@Valid @RequestPart("data") RegisterRequest request,
			@RequestPart(value = "photo", required = false) MultipartFile photo, HttpServletRequest http) {
		return authService.register(request, photo, http.getRemoteAddr());
	}

	/** Form "Login Member". Token dikirim sebagai cookie HttpOnly. */
	@PostMapping("/login")
	public ResponseEntity<MemberResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
		Member member = authService.authenticate(request, http.getRemoteAddr());
		String token = tokenService.issue(member);
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, authCookies.create(token).toString())
				.body(MemberResponse.from(member));
	}

	/** Cookie dihapus dan sesi di server diakhiri, jadi token yang sempat tersalin pun tidak bisa dipakai lagi. */
	@PostMapping("/logout")
	public ResponseEntity<Void> logout(@CookieValue(name = AuthCookies.NAME, required = false) String token) {
		sessionTokens.decode(token, TokenService.ROLE_MEMBER).ifPresent(jwt -> authService.logout(Long.valueOf(jwt.getSubject()),
				AccountTokenConverter.versionOf(jwt)));
		return ResponseEntity.noContent()
				.header(HttpHeaders.SET_COOKIE, authCookies.clear().toString())
				.build();
	}

	/** Data member yang sedang login; 401 kalau belum login. Dipanggil tiap aplikasi dibuka, jadi sesi diperpanjang di sini. */
	@GetMapping("/me")
	public ResponseEntity<MemberResponse> me(@AuthenticationPrincipal Jwt jwt) {
		MemberResponse member = authService.currentMember(Long.valueOf(jwt.getSubject()));
		ResponseEntity.BodyBuilder response = ResponseEntity.ok();
		tokenService.renew(jwt).ifPresent(token -> response.header(HttpHeaders.SET_COOKIE, authCookies.create(token).toString()));
		return response.body(member);
	}
}
