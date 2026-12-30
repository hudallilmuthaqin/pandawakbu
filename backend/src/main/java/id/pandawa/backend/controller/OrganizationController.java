package id.pandawa.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.OrganizationResponse;
import id.pandawa.backend.service.OrganizationService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/organization")
@RequiredArgsConstructor
public class OrganizationController {

	private final OrganizationService organizationService;

	/** Halaman "Struktur Organisasi". */
	@GetMapping
	public OrganizationResponse current() {
		return organizationService.findCurrent();
	}
}
