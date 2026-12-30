package id.pandawa.backend.controller.admin;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.SortDefault;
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

import id.pandawa.backend.dto.TermsResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.Dashboard;
import id.pandawa.backend.dto.admin.AdminContentDtos.NewsDetail;
import id.pandawa.backend.dto.admin.AdminContentDtos.NewsRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PositionRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PositionResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.SponsorRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.SponsorResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.TermsRequest;
import id.pandawa.backend.model.TermsKind;
import id.pandawa.backend.service.TermsService;
import id.pandawa.backend.service.admin.AdminContentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Panel admin: Dashboard, Informasi, Struktur Organisasi, Sponsor, Syarat & Ketentuan. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminContentController {

	private final AdminContentService contentService;
	private final TermsService termsService;

	@GetMapping("/dashboard")
	public Dashboard dashboard() {
		return contentService.dashboard();
	}

	// ===== Informasi (multipart: "data" JSON + "image" opsional) =====

	@GetMapping("/news")
	public Page<NewsDetail> news(@RequestParam(required = false) String q,
			@PageableDefault(size = 20) @SortDefault.SortDefaults({
					@SortDefault(sort = "updatedAt", direction = Sort.Direction.DESC),
					@SortDefault(sort = "id", direction = Sort.Direction.DESC) }) Pageable pageable) {
		return contentService.searchNews(q, pageable);
	}

	@GetMapping("/news/{id}")
	public NewsDetail newsDetail(@PathVariable Long id) {
		return contentService.newsDetail(id);
	}

	@PostMapping(value = "/news", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public NewsDetail createNews(@Valid @RequestPart("data") NewsRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return contentService.createNews(request, image);
	}

	@PutMapping(value = "/news/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public NewsDetail updateNews(@PathVariable Long id, @Valid @RequestPart("data") NewsRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return contentService.updateNews(id, request, image);
	}

	@DeleteMapping("/news/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteNews(@PathVariable Long id) {
		contentService.deleteNews(id);
	}

	// ===== Struktur Organisasi =====

	@GetMapping("/organization/periods")
	public List<String> periods() {
		return contentService.periods();
	}

	@GetMapping("/organization")
	public List<PositionResponse> positions(@RequestParam String period) {
		return contentService.positions(period);
	}

	/** Multipart: "data" JSON + "photos" (opsional, foto pengurus baru; dirujuk lewat holders[i].photoIndex). */
	@PostMapping(value = "/organization", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public PositionResponse createPosition(@Valid @RequestPart("data") PositionRequest request,
			@RequestPart(value = "photos", required = false) List<MultipartFile> photos) {
		return contentService.createPosition(request, photos);
	}

	@PutMapping(value = "/organization/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public PositionResponse updatePosition(@PathVariable Long id, @Valid @RequestPart("data") PositionRequest request,
			@RequestPart(value = "photos", required = false) List<MultipartFile> photos) {
		return contentService.updatePosition(id, request, photos);
	}

	@DeleteMapping("/organization/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deletePosition(@PathVariable Long id) {
		contentService.deletePosition(id);
	}

	// ===== Sponsor (multipart: "data" JSON + "image" logo) =====

	@GetMapping("/sponsors")
	public List<SponsorResponse> sponsors() {
		return contentService.sponsors();
	}

	@PostMapping(value = "/sponsors", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public SponsorResponse createSponsor(@Valid @RequestPart("data") SponsorRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return contentService.createSponsor(request, image);
	}

	@PutMapping(value = "/sponsors/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public SponsorResponse updateSponsor(@PathVariable Long id, @Valid @RequestPart("data") SponsorRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return contentService.updateSponsor(id, request, image);
	}

	@DeleteMapping("/sponsors/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteSponsor(@PathVariable Long id) {
		contentService.deleteSponsor(id);
	}

	// ===== Syarat & Ketentuan =====

	@GetMapping("/terms")
	public List<TermsResponse> terms() {
		return termsService.findAll();
	}

	@PutMapping("/terms/{kind}")
	public TermsResponse updateTerms(@PathVariable TermsKind kind, @Valid @RequestBody TermsRequest request) {
		return termsService.update(kind, request);
	}
}
