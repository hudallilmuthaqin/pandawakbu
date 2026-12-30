package id.pandawa.backend.controller;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.SponsorResponse;
import id.pandawa.backend.service.SponsorService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/sponsors")
@RequiredArgsConstructor
public class SponsorController {

	private final SponsorService sponsorService;

	/** Halaman "Sponsor": sponsor aktif sesuai urutan tampil. */
	@GetMapping
	public List<SponsorResponse> list() {
		return sponsorService.findActive();
	}
}
