package id.pandawa.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.ClubInfoResponse;
import id.pandawa.backend.service.ClubInfoService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/club-info")
@RequiredArgsConstructor
public class ClubInfoController {

	private final ClubInfoService clubInfoService;

	/** Halaman "Info" (menu Lainnya): logo, nama, kontak, lokasi klub. */
	@GetMapping
	public ClubInfoResponse find() {
		return clubInfoService.find();
	}
}
