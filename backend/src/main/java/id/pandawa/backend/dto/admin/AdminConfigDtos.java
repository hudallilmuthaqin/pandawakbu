package id.pandawa.backend.dto.admin;

import java.time.Instant;
import java.util.List;

import id.pandawa.backend.model.NotificationTemplate;
import id.pandawa.backend.model.NotificationType;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTO panel admin menu "Konfigurasi": template notifikasi & info klub. */
public final class AdminConfigDtos {

	private AdminConfigDtos() {
	}

	// ===== Template notifikasi =====

	/** placeholders = variabel yang boleh dipakai di judul & isi, mis. "nama" untuk {nama}. */
	public record TemplateResponse(NotificationType type, String title, String body, boolean enabled, List<String> placeholders,
			Instant updatedAt) {

		public static TemplateResponse from(NotificationTemplate t) {
			return new TemplateResponse(t.getType(), t.getTitle(), t.getBody(), t.isEnabled(), t.getType().placeholders(), t.getUpdatedAt());
		}
	}

	public record TemplateRequest(
			@NotBlank(message = "Judul wajib diisi") @Size(max = 150, message = "Judul maksimal 150 karakter") String title,
			@NotBlank(message = "Isi pesan wajib diisi") @Size(max = 500, message = "Isi pesan maksimal 500 karakter") String body,
			boolean enabled) {
	}

	// ===== Info klub (multipart: "data" JSON + "image" logo opsional) =====

	public record ClubInfoRequest(
			@NotBlank(message = "Nama klub wajib diisi") @Size(max = 100, message = "Nama maksimal 100 karakter") String name,
			@Size(max = 1000, message = "Deskripsi maksimal 1000 karakter") String about,
			@Size(max = 30) @Pattern(regexp = "^$|^\\+?[0-9 -]{8,20}$", message = "Format nomor WhatsApp tidak valid (contoh: 081234567890)") String whatsapp,
			@Size(max = 30) @Pattern(regexp = "^$|^\\+?[0-9 ()-]{6,20}$", message = "Format nomor telepon tidak valid") String phone,
			@Size(max = 150) @Email(message = "Format email tidak valid") String email,
			@Size(max = 100) @Pattern(regexp = "^$|^@?[A-Za-z0-9._]{1,30}$", message = "Username Instagram tidak valid (contoh: pbpandawa)") String instagram,
			@Size(max = 500, message = "Alamat maksimal 500 karakter") String address,
			@Size(max = 500) @Pattern(regexp = "^$|^https?://.+", message = "Link Google Maps harus diawali http:// atau https://") String mapsUrl) {
	}
}
