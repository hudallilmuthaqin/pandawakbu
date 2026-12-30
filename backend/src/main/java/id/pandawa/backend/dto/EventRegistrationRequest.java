package id.pandawa.backend.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Data dari form "Pendaftaran Event". */
public record EventRegistrationRequest(
		@NotBlank(message = "Pilih kategori pertandingan")
		String competitionCategory,

		@NotBlank(message = "No. HP wajib diisi")
		@Pattern(regexp = "^(\\+62|62|0)8[0-9]{7,12}$", message = "Format No. HP tidak valid")
		String phone,

		@Size(max = 100, message = "Asal klub / instansi maksimal 100 karakter")
		String club,

		@NotBlank(message = "Email wajib diisi")
		@Email(message = "Format email tidak valid")
		@Size(max = 150)
		String email,

		@AssertTrue(message = "Anda harus menyetujui Syarat & Ketentuan")
		boolean agreeTerms) {
}
