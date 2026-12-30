package id.pandawa.backend.controller.admin;

import org.springframework.web.bind.annotation.RequestBody;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddRegistrationsResult;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddGuestRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.AddRegistrationsRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PairRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PairResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.RegistrationCandidate;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.admin.AdminContentDtos.EventDetail;
import id.pandawa.backend.dto.admin.AdminContentDtos.EventRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.RegistrationRow;
import id.pandawa.backend.service.admin.AdminEventPairService;
import id.pandawa.backend.service.admin.AdminEventService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Kelola event & pendaftarnya. Form dikirim multipart: bagian "data" (JSON) dan "image" (opsional). */
@RestController
@RequestMapping("/api/admin/events")
@RequiredArgsConstructor
public class AdminEventController {

	private final AdminEventService eventService;
	private final AdminEventPairService pairService;

	@GetMapping
	public Page<EventDetail> list(@RequestParam(required = false) String q,
			@PageableDefault(size = 20, sort = "startDate", direction = Sort.Direction.DESC) Pageable pageable) {
		return eventService.search(q, pageable);
	}

	@GetMapping("/{id}")
	public EventDetail detail(@PathVariable Long id) {
		return eventService.detail(id);
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public EventDetail create(@Valid @RequestPart("data") EventRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return eventService.create(request, image);
	}

	@PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public EventDetail update(@PathVariable Long id, @Valid @RequestPart("data") EventRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return eventService.update(id, request, image);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		eventService.delete(id);
	}

	@GetMapping("/{id}/registrations")
	public List<RegistrationRow> registrations(@PathVariable Long id) {
		return eventService.registrations(id);
	}

	@GetMapping("/{id}/registration-candidates")
	public List<RegistrationCandidate> candidates(@PathVariable Long id, @RequestParam String category) {
		return eventService.candidates(id, category);
	}

	@PostMapping("/{id}/registrations")
	public AddRegistrationsResult addRegistrations(@PathVariable Long id, @Valid @RequestBody AddRegistrationsRequest request) {
		return eventService.addRegistrations(id, request);
	}

	/** Daftarkan peserta non-member (tanpa akun member). */
	@PostMapping("/{id}/registrations/guest")
	public RegistrationRow addGuest(@PathVariable Long id, @Valid @RequestBody AddGuestRequest request) {
		return eventService.addGuest(id, request);
	}

	@GetMapping("/{id}/pairs")
	public List<PairResponse> pairs(@PathVariable Long id) {
		return pairService.pairs(id);
	}

	@PostMapping("/{id}/pairs")
	@ResponseStatus(HttpStatus.CREATED)
	public PairResponse createPair(@PathVariable Long id, @Valid @RequestBody PairRequest request) {
		return pairService.create(id, request);
	}

	@DeleteMapping("/{id}/pairs/{pairId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deletePair(@PathVariable Long id, @PathVariable Long pairId) {
		pairService.delete(id, pairId);
	}

	@DeleteMapping("/{id}/registrations/{registrationId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeRegistration(@PathVariable Long id, @PathVariable Long registrationId) {
		eventService.removeRegistration(id, registrationId);
	}

	/** Unduh daftar peserta (CSV, dengan BOM agar huruf terbaca benar di Excel). */
	@GetMapping("/{id}/registrations/export")
	public ResponseEntity<byte[]> export(@PathVariable Long id) {
		byte[] body = ("﻿" + eventService.registrationsCsv(id)).getBytes(StandardCharsets.UTF_8);
		return ResponseEntity.ok()
				.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.attachment().filename(eventService.csvFileName(id)).build().toString())
				.body(body);
	}
}
