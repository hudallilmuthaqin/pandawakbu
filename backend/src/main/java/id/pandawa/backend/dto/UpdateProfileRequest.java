package id.pandawa.backend.dto;

import java.time.LocalDate;

import id.pandawa.backend.model.Gender;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Data dari halaman "Edit Profil". Foto dikirim terpisah sebagai bagian multipart "photo" (opsional). */
public record UpdateProfileRequest(
		@NotBlank(message = "Nama lengkap wajib diisi")
		@Size(max = 100, message = "Nama lengkap maksimal 100 karakter")
		String fullName,

		@Past(message = "Tanggal lahir harus sebelum hari ini")
		LocalDate birthDate,

		@Size(max = 100, message = "Asal daerah maksimal 100 karakter")
		String originRegion,

		/** Opsional: member lama mungkin belum mengisinya. */
		Gender gender,

		@NotBlank(message = "Email wajib diisi")
		@Email(message = "Format email tidak valid")
		@Size(max = 150)
		String email,

		@Pattern(regexp = "^((\\+62|62|0)8[0-9]{7,12})?$", message = "Format No. HP tidak valid")
		String phone,

		boolean showEmail,

		boolean showPhone,

		boolean showBirthDate,

		/** Password saat ini; wajib kalau email diganti (email dipakai untuk login). */
		String currentPassword) {
}
