package id.pandawa.backend.dto;

import java.time.LocalDate;

import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;

/** Bentuk data member yang dikirim ke frontend (lapisan View dalam bentuk JSON). */
public record MemberResponse(
		Long id,
		String memberNumber,
		String fullName,
		String email,
		String phone,
		LocalDate birthDate,
		String originRegion,
		Gender gender,
		String photoUrl,
		MemberCategory category,
		MemberStatus status,
		LocalDate validUntil,
		boolean showEmail,
		boolean showPhone,
		boolean showBirthDate) {

	/** Data lengkap, untuk member itu sendiri. */
	public static MemberResponse from(Member m) {
		return new MemberResponse(m.getId(), m.getMemberNumber(), m.getFullName(), m.getEmail(),
				m.getPhone(), m.getBirthDate(), m.getOriginRegion(), m.getGender(), m.getPhotoUrl(),
				m.getCategory(), m.getStatus(), m.getValidUntil(), m.isShowEmail(), m.isShowPhone(), m.isShowBirthDate());
	}

	/**
	 * Data yang dilihat member lain: email / No. HP / tanggal lahir dikosongkan kalau pemiliknya memilih
	 * menyembunyikan. No. Member tidak pernah dikirim karena dipakai untuk login.
	 */
	public static MemberResponse forOtherMember(Member m) {
		return new MemberResponse(m.getId(), null, m.getFullName(),
				m.isShowEmail() ? m.getEmail() : null, m.isShowPhone() ? m.getPhone() : null,
				m.isShowBirthDate() ? m.getBirthDate() : null, m.getOriginRegion(), m.getGender(), m.getPhotoUrl(),
				m.getCategory(), m.getStatus(), m.getValidUntil(), m.isShowEmail(), m.isShowPhone(), m.isShowBirthDate());
	}
}
