package id.pandawa.backend.service.admin;

import java.time.Duration;
import java.time.Instant;
import java.util.OptionalLong;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.admin.AdminAuthDtos.AdminResponse;
import id.pandawa.backend.dto.admin.AdminAuthDtos.ChangePasswordRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.LoginRequest;
import id.pandawa.backend.dto.admin.AdminAuthDtos.TwoFactorSetupResponse;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.exception.TwoFactorRequiredException;
import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.security.AttemptLimiter;
import id.pandawa.backend.security.SecretCipher;
import id.pandawa.backend.security.Totp;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminAuthService {

	private static final String INVALID_LOGIN = "Username atau password salah";
	private static final String INVALID_CODE = "Kode verifikasi salah atau sudah dipakai";
	private static final String TOTP_ISSUER = "PB Pandawa Admin";

	/** Login admin gagal: maksimal 5x per username dan 20x per IP dalam 15 menit. */
	private static final int MAX_FAILS_PER_ACCOUNT = 5;
	private static final int MAX_FAILS_PER_IP = 20;
	private static final Duration FAIL_WINDOW = Duration.ofMinutes(15);
	private static final String TOO_MANY_LOGINS = "Terlalu banyak percobaan login yang gagal.";

	private final AdminUserRepository adminUserRepository;
	private final PasswordEncoder passwordEncoder;
	private final AttemptLimiter attemptLimiter;
	private final SecretCipher secretCipher;

	/**
	 * Username & password, lalu kode authenticator kalau verifikasi 2 langkah aktif.
	 * Admin yang belum menyiapkan 2FA tetap bisa masuk, tetapi sesinya hanya untuk menyiapkan 2FA
	 * (lihat AccountTokenConverter: ROLE_ADMIN_SETUP); fitur admin lain baru terbuka setelah 2FA aktif.
	 */
	@Transactional(noRollbackFor = { BadCredentialsException.class, TwoFactorRequiredException.class })
	public AdminUser authenticate(LoginRequest request, String clientIp) {
		String username = request.username().trim();
		String accountKey = "login:admin:" + username.toLowerCase();
		String ipKey = "login:admin-ip:" + clientIp;
		attemptLimiter.check(accountKey, MAX_FAILS_PER_ACCOUNT, FAIL_WINDOW, TOO_MANY_LOGINS);
		attemptLimiter.check(ipKey, MAX_FAILS_PER_IP, FAIL_WINDOW, TOO_MANY_LOGINS);

		AdminUser admin = adminUserRepository.findByUsernameIgnoreCase(username)
				.filter(a -> passwordEncoder.matches(request.password(), a.getPasswordHash()))
				.orElse(null);
		if (admin == null) {
			recordFailure(accountKey, ipKey);
			throw new BadCredentialsException(INVALID_LOGIN);
		}
		if (admin.getTotpSecret() != null) {
			if (request.code() == null || request.code().isBlank()) {
				throw new TwoFactorRequiredException();
			}
			OptionalLong step = Totp.verify(totpSecret(admin), request.code(), admin.getTotpLastStep());
			if (step.isEmpty()) {
				recordFailure(accountKey, ipKey);
				throw new BadCredentialsException(INVALID_CODE);
			}
			admin.setTotpLastStep(step.getAsLong());
		}
		attemptLimiter.reset(accountKey);
		admin.setLastLoginAt(Instant.now());
		return admin;
	}

	public AdminResponse current(Long adminId) {
		return AdminResponse.from(find(adminId));
	}

	/** Ganti password: semua sesi admin ini (di perangkat lain) berakhir; sesi saat ini diberi token baru. */
	@Transactional
	public AdminUser changePassword(Long adminId, ChangePasswordRequest request) {
		AdminUser admin = find(adminId);
		if (!passwordEncoder.matches(request.currentPassword(), admin.getPasswordHash())) {
			throw new FieldValidationException("currentPassword", "Password lama salah");
		}
		admin.setPasswordHash(passwordEncoder.encode(request.newPassword()));
		admin.setTokenVersion(admin.getTokenVersion() + 1);
		return admin;
	}

	@Transactional
	public void logout(Long adminId, Integer tokenVersion) {
		adminUserRepository.findById(adminId)
				.filter(a -> tokenVersion != null && a.getTokenVersion() == tokenVersion)
				.ifPresent(a -> a.setTokenVersion(a.getTokenVersion() + 1));
	}

	/** Langkah 1: buat kunci baru (belum aktif sampai dikonfirmasi dengan kode dari aplikasi authenticator). */
	@Transactional
	public TwoFactorSetupResponse startTwoFactorSetup(Long adminId) {
		AdminUser admin = find(adminId);
		if (admin.getTotpSecret() != null) {
			throw new ConflictException("Verifikasi 2 langkah sudah aktif");
		}
		String secret = Totp.newSecret();
		admin.setTotpPendingSecret(secretCipher.encrypt(secret, SecretCipher.CTX_TOTP_PENDING_SECRET));
		return new TwoFactorSetupResponse(secret, Totp.otpauthUri(TOTP_ISSUER, admin.getUsername(), secret));
	}

	/**
	 * Langkah 2: kode dari aplikasi cocok -> verifikasi 2 langkah aktif. Sesi lain milik admin ini (yang dibuat
	 * hanya dengan password) diakhiri; perangkat ini mendapat sesi baru berakses penuh (lihat AdminAuthController).
	 * Verifikasi 2 langkah wajib, jadi tidak ada endpoint untuk menonaktifkannya (reset hanya oleh pengelola server).
	 */
	@Transactional
	public AdminUser confirmTwoFactor(Long adminId, String code) {
		AdminUser admin = find(adminId);
		if (admin.getTotpSecret() != null) {
			throw new ConflictException("Verifikasi 2 langkah sudah aktif");
		}
		if (admin.getTotpPendingSecret() == null) {
			throw new ConflictException("Mulai penyiapan verifikasi 2 langkah terlebih dahulu");
		}
		String pending = secretCipher.decrypt(admin.getTotpPendingSecret(), SecretCipher.CTX_TOTP_PENDING_SECRET);
		OptionalLong step = Totp.verify(pending, code, null);
		if (step.isEmpty()) {
			throw new FieldValidationException("code", INVALID_CODE);
		}
		admin.setTotpSecret(secretCipher.encrypt(pending, SecretCipher.CTX_TOTP_SECRET));
		admin.setTotpPendingSecret(null);
		admin.setTotpLastStep(step.getAsLong());
		admin.setTokenVersion(admin.getTokenVersion() + 1);
		return admin;
	}

	private String totpSecret(AdminUser admin) {
		return secretCipher.decrypt(admin.getTotpSecret(), SecretCipher.CTX_TOTP_SECRET);
	}

	private void recordFailure(String accountKey, String ipKey) {
		attemptLimiter.record(accountKey, FAIL_WINDOW);
		attemptLimiter.record(ipKey, FAIL_WINDOW);
	}

	private AdminUser find(Long adminId) {
		return adminUserRepository.findById(adminId)
				.orElseThrow(() -> new ResourceNotFoundException("Admin tidak ditemukan"));
	}
}
