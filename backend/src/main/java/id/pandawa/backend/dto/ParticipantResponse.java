package id.pandawa.backend.dto;

import java.time.Instant;

import id.pandawa.backend.model.EventRegistration;

/**
 * Peserta yang tampil di Detail Event. No. HP & email pendaftaran tidak dikirim ke member lain.
 *
 * @param mine true kalau pendaftaran ini milik member yang sedang login (bisa dibatalkan)
 */
public record ParticipantResponse(
		Long id,
		Long memberId,
		String fullName,
		String photoUrl,
		String competitionCategory,
		String club,
		Instant registeredAt,
		boolean mine,
		/** true = peserta non-member (memberId & photoUrl null) */
		boolean guest) {

	public static ParticipantResponse from(EventRegistration r, Long viewerId) {
		Long memberId = r.isGuest() ? null : r.getMember().getId();
		return new ParticipantResponse(r.getId(), memberId, r.getFullName(), r.isGuest() ? null : r.getMember().getPhotoUrl(),
				r.getCompetitionCategory(), r.getClub(), r.getCreatedAt(), memberId != null && memberId.equals(viewerId), r.isGuest());
	}
}
