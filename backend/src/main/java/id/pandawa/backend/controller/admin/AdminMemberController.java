package id.pandawa.backend.controller.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.admin.AdminMemberDtos.ApproveRequest;
import id.pandawa.backend.dto.admin.AdminMemberDtos.MemberDetail;
import id.pandawa.backend.dto.admin.AdminMemberDtos.MemberRow;
import id.pandawa.backend.dto.admin.AdminMemberDtos.SetPasswordRequest;
import id.pandawa.backend.dto.admin.AdminMemberDtos.UpdateRequest;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.service.admin.AdminMemberService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/admin/members")
@RequiredArgsConstructor
public class AdminMemberController {

	private final AdminMemberService memberService;

	@GetMapping
	public Page<MemberRow> list(
			@RequestParam(required = false) String q,
			@RequestParam(required = false) MemberStatus status,
			@RequestParam(required = false) MemberCategory category,
			@PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
		return memberService.search(q, status, category, pageable);
	}

	@GetMapping("/{id}")
	public MemberDetail detail(@PathVariable Long id) {
		return memberService.detail(id);
	}

	@PostMapping("/{id}/approve")
	public MemberDetail approve(@PathVariable Long id, @Valid @RequestBody ApproveRequest request) {
		return memberService.approve(id, request);
	}

	@PutMapping("/{id}")
	public MemberDetail update(@PathVariable Long id, @Valid @RequestBody UpdateRequest request) {
		return memberService.update(id, request);
	}

	@PutMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public MemberDetail updatePhoto(@PathVariable Long id, @RequestPart("photo") MultipartFile photo) {
		return memberService.updatePhoto(id, photo);
	}

	@PutMapping("/{id}/password")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void setPassword(@PathVariable Long id, @Valid @RequestBody SetPasswordRequest request) {
		memberService.setPassword(id, request.newPassword());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		memberService.delete(id);
	}
}
