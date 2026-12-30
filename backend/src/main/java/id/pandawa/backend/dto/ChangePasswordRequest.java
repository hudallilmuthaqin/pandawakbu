package id.pandawa.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

/** Halaman "Ubah Password" member. */
public record ChangePasswordRequest(
		@NotBlank(message = "Masukkan password saat ini") String currentPassword,
		@NotBlank(message = "Password baru wajib diisi")
		@Pattern(regexp = PasswordPolicy.MEMBER_PATTERN, message = PasswordPolicy.MEMBER_MESSAGE) String newPassword) {
}
