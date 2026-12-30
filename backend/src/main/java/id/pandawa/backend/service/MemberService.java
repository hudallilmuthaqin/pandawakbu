package id.pandawa.backend.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.MemberSummaryResponse;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MemberService {

	private final MemberRepository memberRepository;

	/**
	 * Daftar member untuk halaman "Member": yang aktif dan yang masih menunggu persetujuan.
	 * Member nonaktif tidak ditampilkan; member yang sedang melihat ikut tampil.
	 */
	public Page<MemberSummaryResponse> findMembers(String search, MemberCategory category, Gender gender, Pageable pageable,
			Long viewerId) {
		String keyword = search == null ? "" : search.trim();
		// Member yang sedang melihat selalu di paling atas (halaman pertama), sisanya urut nama.
		// Ia dikeluarkan dari halaman biasa agar tidak muncul dua kali saat menggulir.
		Page<MemberSummaryResponse> rest = memberRepository.search(MemberStatus.INACTIVE, viewerId, category, gender, keyword, pageable)
				.map(MemberSummaryResponse::from);
		MemberSummaryResponse self = viewerId == null ? null : memberRepository.findByIdAndStatusNot(viewerId, MemberStatus.INACTIVE)
				.filter(m -> category == null || category == m.getCategory())
				.filter(m -> gender == null || gender == m.getGender())
				.filter(m -> m.getFullName().toLowerCase(Locale.ROOT).contains(keyword.toLowerCase(Locale.ROOT)))
				.map(MemberSummaryResponse::from)
				.orElse(null);
		if (self == null) return rest;
		List<MemberSummaryResponse> content = new ArrayList<>(rest.getContent());
		if (pageable.getPageNumber() == 0) content.add(0, self);
		return new PageImpl<>(content, pageable, rest.getTotalElements() + 1) {
			// Total halaman tetap mengikuti daftar tanpa diri sendiri, supaya tidak ada halaman kosong di akhir
			@Override
			public int getTotalPages() {
				return rest.getTotalPages();
			}
		};
	}

	public MemberResponse findMember(Long id, Long viewerId) {
		return memberRepository.findByIdAndStatusNot(id, MemberStatus.INACTIVE)
				.map(m -> m.getId().equals(viewerId) ? MemberResponse.from(m) : MemberResponse.forOtherMember(m))
				.orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
	}

}
