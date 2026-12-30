package id.pandawa.backend.controller.admin;

import id.pandawa.backend.repository.ClubInfoRepository;
import id.pandawa.backend.model.ClubInfo;
import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.ClubInfoResponse;
import id.pandawa.backend.dto.admin.AdminConfigDtos.ClubInfoRequest;
import id.pandawa.backend.dto.admin.AdminConfigDtos.TemplateRequest;
import id.pandawa.backend.dto.admin.AdminConfigDtos.TemplateResponse;
import id.pandawa.backend.model.NotificationType;
import id.pandawa.backend.service.admin.AdminConfigService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Panel admin menu "Konfigurasi": template notifikasi & info klub. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminConfigController {

	private final AdminConfigService configService;
	private final ClubInfoRepository clubInfoRepository;

	@GetMapping("/notification-templates")
	public List<TemplateResponse> templates() {
		return configService.templates();
	}

	@PutMapping("/notification-templates/{type}")
	public TemplateResponse updateTemplate(@PathVariable NotificationType type, @Valid @RequestBody TemplateRequest request) {
		return configService.updateTemplate(type, request);
	}

	/** Saklar fitur "Bid" (tantangan traktiran) di pertandingan event. */
	@GetMapping("/bid-settings")
	public BidSettings bidSettings() {
		return new BidSettings(club().isBidEnabled());
	}

	@PutMapping("/bid-settings")
	@org.springframework.transaction.annotation.Transactional
	public BidSettings saveBidSettings(@RequestBody BidSettings request) {
		ClubInfo c = club();
		c.setBidEnabled(request.enabled());
		clubInfoRepository.save(c);
		return new BidSettings(c.isBidEnabled());
	}

	public record BidSettings(boolean enabled) {
	}

	private ClubInfo club() {
		return clubInfoRepository.findAll().stream().findFirst().orElseThrow(() -> new IllegalStateException("Data info klub belum ada"));
	}

	@GetMapping("/club-info")
	public ClubInfoResponse clubInfo() {
		return configService.clubInfo();
	}

	@PutMapping(value = "/club-info", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public ClubInfoResponse updateClubInfo(@Valid @RequestPart("data") ClubInfoRequest request,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return configService.updateClubInfo(request, image);
	}
}
