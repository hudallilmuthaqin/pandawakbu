package id.pandawa.backend.controller;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.MemberSummaryResponse;
import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.service.MemberService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/members")
@RequiredArgsConstructor
public class MemberController {

	private final MemberService memberService;

	private static final int MAX_PAGE_SIZE = 50;

	/**
	 * Halaman "Member": cari nama + filter tab Semua/Atlet/Pelatih/Pengurus. Urutan selalu berdasarkan nama (A-Z / Z-A);
	 * kolom sort lain dari luar diabaikan agar urutan tidak bisa dipakai menebak email / No. HP yang disembunyikan.
	 */
	@GetMapping
	public Page<MemberSummaryResponse> list(
			@RequestParam(required = false) String search,
			@RequestParam(required = false) MemberCategory category,
			@RequestParam(required = false) Gender gender,
			@PageableDefault(size = 20) Pageable pageable,
			@AuthenticationPrincipal Jwt jwt) {
		// Hanya arah urutan nama (A-Z / Z-A) yang diikuti dari parameter sort
		Sort.Order nameOrder = pageable.getSort().getOrderFor("fullName");
		Sort.Direction direction = nameOrder == null ? Sort.Direction.ASC : nameOrder.getDirection();
		Pageable byName = PageRequest.of(pageable.getPageNumber(), Math.min(pageable.getPageSize(), MAX_PAGE_SIZE),
				Sort.by(new Sort.Order(direction, "fullName").ignoreCase(), new Sort.Order(direction, "id")));
		return memberService.findMembers(search, category, gender, byName, Long.valueOf(jwt.getSubject()));
	}

	/** Halaman "Profil Member". */
	@GetMapping("/{id}")
	public MemberResponse detail(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		return memberService.findMember(id, Long.valueOf(jwt.getSubject()));
	}

}
