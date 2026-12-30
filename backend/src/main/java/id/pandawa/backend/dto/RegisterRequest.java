package id.pandawa.backend.dto;

import java.time.LocalDate;

import id.pandawa.backend.model.Gender;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Data dari form "Registrasi Member". */
public record RegisterRequest(
		@NotBlank(message = "Nama lengkap wajib diisi")
		@Size(max = 100, message = "Nama lengkap maksimal 100 karakter")
		String fullName,

		String address,

		@Pattern(regexp = "^((\\+62|62|0)8[0-9]{7,12})?$", message = "Format No. HP tidak valid")
		String phone,

		@Past(message = "Tanggal lahir harus sebelum hari ini")
		LocalDate birthDate,

		@Size(max = 100, message = "Asal daerah maksimal 100 karakter")
		String originRegion,

		@NotNull(message = "Jenis kelamin wajib dipilih")
		Gender gender,

		@NotBlank(message = "Email wajib diisi")
		@Email(message = "Format email tidak valid")
		@Size(max = 150)
		String email,

		@NotBlank(message = "Password wajib diisi")
		@Pattern(regexp = PasswordPolicy.MEMBER_PATTERN, message = PasswordPolicy.MEMBER_MESSAGE)
		String password,

		@NotBlank(message = "Konfirmasi password wajib diisi")
		String confirmPassword,

		@AssertTrue(message = "Anda harus menyetujui Syarat & Ketentuan")
		boolean agreeTerms) {
}
