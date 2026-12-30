package id.pandawa.backend.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

/** Mengubah id dari token login menjadi {@link Actor} (nama yang dicatat sebagai pembuat sesi / match). */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ActorResolver {

	private final AdminUserRepository adminUserRepository;
	private final MemberRepository memberRepository;

	public Actor admin(Long adminId) {
		return Actor.admin(adminUserRepository.findById(adminId).map(a -> a.getFullName()).orElse("Admin"));
	}

	/** Member aktif berkategori pengurus; selain itu ditolak (dicek ulang tiap request, jadi kategori yang dicabut langsung berlaku). */
	public Actor pengurus(Long memberId) {
		Member m = memberRepository.findById(memberId).orElse(null);
		if (m == null || m.getStatus() != MemberStatus.ACTIVE || m.getCategory() != MemberCategory.PENGURUS) {
			throw new ForbiddenException("Menu ini khusus member berstatus pengurus.");
		}
		return Actor.pengurus(m.getFullName(), m.getId());
	}
}
