package id.pandawa.backend.dto;

import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;

/** Data ringkas untuk daftar member (tanpa data pribadi). */
public record MemberSummaryResponse(Long id, String fullName, MemberCategory category, MemberStatus status, String photoUrl) {

	public static MemberSummaryResponse from(Member m) {
		return new MemberSummaryResponse(m.getId(), m.getFullName(), m.getCategory(), m.getStatus(), m.getPhotoUrl());
	}
}
