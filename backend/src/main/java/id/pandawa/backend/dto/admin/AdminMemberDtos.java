package id.pandawa.backend.dto.admin;

import java.time.Instant;
import java.time.LocalDate;

import id.pandawa.backend.dto.PasswordPolicy;
import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTO untuk kelola member di panel admin. Admin melihat data lengkap (termasuk alamat & kontak). */
public final class AdminMemberDtos {

	private AdminMemberDtos() {
	}

	/** Baris tabel daftar member. */
	public record MemberRow(Long id, String memberNumber, String fullName, String email, String phone, String photoUrl,
			MemberCategory category, MemberStatus status, Instant createdAt) {

		public static MemberRow from(Member m) {
			return new MemberRow(m.getId(), m.getMemberNumber(), m.getFullName(), m.getEmail(), m.getPhone(),
					m.getPhotoUrl(), m.getCategory(), m.getStatus(), m.getCreatedAt());
		}
	}

	public record MemberDetail(Long id, String memberNumber, String fullName, String email, String phone, String address,
			LocalDate birthDate, String originRegion, Gender gender, String photoUrl, MemberCategory category, MemberStatus status,
			LocalDate validUntil, boolean showEmail, boolean showPhone, Instant createdAt, Instant updatedAt,
			long eventRegistrations) {

		public static MemberDetail from(Member m, long eventRegistrations) {
			return new MemberDetail(m.getId(), m.getMemberNumber(), m.getFullName(), m.getEmail(), m.getPhone(),
					m.getAddress(), m.getBirthDate(), m.getOriginRegion(), m.getGender(), m.getPhotoUrl(), m.getCategory(), m.getStatus(),
					m.getValidUntil(), m.isShowEmail(), m.isShowPhone(), m.getCreatedAt(), m.getUpdatedAt(), eventRegistrations);
		}
	}

	/** Setujui pendaftaran: tetapkan kategori; No. Member dibuat sistem kalau belum ada. */
	public record ApproveRequest(
			@NotNull(message = "Pilih kategori member") MemberCategory category,
			LocalDate validUntil) {
	}

	public record UpdateRequest(
			@NotBlank(message = "Nama lengkap wajib diisi") @Size(max = 100) String fullName,
			String address,
			@Pattern(regexp = "^((\\+62|62|0)8[0-9]{7,12})?$", message = "Format No. HP tidak valid") String phone,
			@Past(message = "Tanggal lahir harus sebelum hari ini") LocalDate birthDate,
			@NotBlank(message = "Email wajib diisi") @Email(message = "Format email tidak valid") @Size(max = 150) String email,
			@Size(max = 100) String originRegion,
			Gender gender,
			MemberCategory category,
			@NotNull(message = "Status wajib diisi") MemberStatus status,
			LocalDate validUntil,
			boolean showEmail,
			boolean showPhone) {
	}

	public record SetPasswordRequest(
			@NotBlank(message = "Password baru wajib diisi")
			@Pattern(regexp = PasswordPolicy.MEMBER_PATTERN, message = PasswordPolicy.MEMBER_MESSAGE) String newPassword) {
	}
}
