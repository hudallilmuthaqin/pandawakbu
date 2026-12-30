package id.pandawa.backend.controller.admin;

import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.admin.AdminAuthDtos.AdminResponse;
import id.pandawa.backend.dto.admin.AdminAuthDtos.ChangePasswordRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.LoginRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.TwoFactorCodeRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.TwoFactorDisableRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.TwoFactorSetupResponse;
import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.security.AccountTokenConverter;
import id.pandawa.backend.security.AuthCookies;
import id.pandawa.backend.security.SessionTokens;
import id.pandawa.backend.security.TokenService;
import id.pandawa.backend.service.admin.AdminAuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/admin/auth")
@RequiredArgsConstructor
public class AdminAuthController {

	private final AdminAuthService adminAuthService;
	private final TokenService tokenService;
	private final AuthCookies authCookies;
	private final SessionTokens sessionTokens;

	@PostMapping("/login")
	public ResponseEntity<AdminResponse> login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
		AdminUser admin = adminAuthService.authenticate(request, http.getRemoteAddr());
		return withSession(admin);
	}

	/** Cookie dihapus dan sesi di server diakhiri. */
	@PostMapping("/logout")
	public ResponseEntity<Void> logout(@CookieValue(name = AuthCookies.ADMIN_NAME, required = false) String token) {
		sessionTokens.decode(token, TokenService.ROLE_ADMIN).ifPresent(jwt -> adminAuthService.logout(
				Long.valueOf(jwt.getSubject()), AccountTokenConverter.versionOf(jwt)));
		return ResponseEntity.noContent()
				.header(HttpHeaders.SET_COOKIE, authCookies.clearAdmin().toString())
				.build();
	}

	@GetMapping("/me")
	public AdminResponse me(@AuthenticationPrincipal Jwt jwt) {
		return adminAuthService.current(Long.valueOf(jwt.getSubject()));
	}

	/** Sesi lain berakhir; perangkat ini langsung mendapat token baru agar tidak ikut keluar. */
	@PutMapping("/password")
	public ResponseEntity<AdminResponse> changePassword(@AuthenticationPrincipal Jwt jwt,
			@Valid @RequestBody ChangePasswordRequest request) {
		return withSession(adminAuthService.changePassword(Long.valueOf(jwt.getSubject()), request));
	}

	@PostMapping("/2fa/setup")
	public TwoFactorSetupResponse startTwoFactorSetup(@AuthenticationPrincipal Jwt jwt) {
		return adminAuthService.startTwoFactorSetup(Long.valueOf(jwt.getSubject()));
	}

	@PostMapping("/2fa/enable")
	public AdminResponse enableTwoFactor(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TwoFactorCodeRequest request) {
		return adminAuthService.confirmTwoFactor(Long.valueOf(jwt.getSubject()), request.code());
	}

	@PostMapping("/2fa/disable")
	public AdminResponse disableTwoFactor(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TwoFactorDisableRequest request) {
		return adminAuthService.disableTwoFactor(Long.valueOf(jwt.getSubject()), request);
	}

	private ResponseEntity<AdminResponse> withSession(AdminUser admin) {
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, authCookies.createAdmin(tokenService.issueAdmin(admin)).toString())
				.body(AdminResponse.from(admin));
	}
}
