package id.pandawa.backend.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.TermsResponse;
import id.pandawa.backend.model.TermsKind;
import id.pandawa.backend.service.TermsService;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/terms")
@RequiredArgsConstructor
public class TermsController {

	private final TermsService termsService;

	/** Pop-up Syarat & Ketentuan (MEMBERSHIP saat registrasi, EVENT saat mendaftar event). Terbuka tanpa login. */
	@GetMapping("/{kind}")
	public TermsResponse find(@PathVariable TermsKind kind) {
		return termsService.find(kind);
	}
}
