package id.pandawa.backend.dto;

import jakarta.validation.constraints.NotBlank;

/** Data dari form "Login Member". identifier = email atau No. Member (PDW02112026030993001). */
public record LoginRequest(
		@NotBlank(message = "Email / No. Member wajib diisi")
		String identifier,

		@NotBlank(message = "Password wajib diisi")
		String password) {
}
