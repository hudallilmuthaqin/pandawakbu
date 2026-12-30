package id.pandawa.backend.dto.admin;

import java.time.Instant;

import id.pandawa.backend.dto.PasswordPolicy;
import id.pandawa.backend.model.AdminUser;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** DTO untuk login & akun admin. */
public final class AdminAuthDtos {

	private AdminAuthDtos() {
	}

	/** code = kode 6 digit authenticator, wajib kalau verifikasi 2 langkah aktif. */
	public record LoginRequest(
			@NotBlank(message = "Username wajib diisi") String username,
			@NotBlank(message = "Password wajib diisi") String password,
			String code) {
	}

	public record ChangePasswordRequest(
			@NotBlank(message = "Password lama wajib diisi") String currentPassword,
			@NotBlank(message = "Password baru wajib diisi")
			@Pattern(regexp = PasswordPolicy.PATTERN, message = PasswordPolicy.MESSAGE) String newPassword) {
	}

	/**
	 * twoFactorSetupRequired = true: 2FA belum aktif, sesi ini hanya untuk menyiapkan 2FA
	 * (frontend menampilkan layar penyiapan wajib sebelum panel admin).
	 */
	public record AdminResponse(Long id, String username, String fullName, Instant lastLoginAt, boolean twoFactorEnabled,
			boolean twoFactorSetupRequired) {

		public static AdminResponse from(AdminUser a) {
			boolean enabled = a.getTotpSecret() != null;
			return new AdminResponse(a.getId(), a.getUsername(), a.getFullName(), a.getLastLoginAt(), enabled, !enabled);
		}
	}

	/** Kunci baru untuk dipindai di aplikasi authenticator (QR dari otpauthUri) atau diketik manual. */
	public record TwoFactorSetupResponse(String secret, String otpauthUri) {
	}

	public record TwoFactorCodeRequest(@NotBlank(message = "Kode verifikasi wajib diisi") String code) {
	}
}
