package id.pandawa.backend.service.admin;

import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.ClubInfoResponse;
import id.pandawa.backend.dto.admin.AdminConfigDtos.ClubInfoRequest;
import id.pandawa.backend.dto.admin.AdminConfigDtos.TemplateRequest;
import id.pandawa.backend.dto.admin.AdminConfigDtos.TemplateResponse;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.NotificationTemplate;
import id.pandawa.backend.model.NotificationType;
import id.pandawa.backend.repository.NotificationTemplateRepository;
import id.pandawa.backend.service.ClubInfoService;
import id.pandawa.backend.service.ImageStorageService;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

/** Panel admin menu "Konfigurasi": template notifikasi & info klub. */
@Service
@RequiredArgsConstructor
@Transactional
public class AdminConfigService {

	private final NotificationTemplateRepository templateRepository;
	private final ClubInfoService clubInfoService;
	private final ImageStorageService imageStorage;

	// ===== Template notifikasi =====

	@Transactional(readOnly = true)
	public List<TemplateResponse> templates() {
		return templateRepository.findAll().stream()
				.sorted(Comparator.comparing(NotificationTemplate::getType))
				.map(TemplateResponse::from)
				.toList();
	}

	public TemplateResponse updateTemplate(NotificationType type, TemplateRequest request) {
		NotificationTemplate template = templateRepository.findById(type)
				.orElseThrow(() -> new ResourceNotFoundException("Template notifikasi tidak ditemukan"));
		checkPlaceholders(type, "title", request.title());
		checkPlaceholders(type, "body", request.body());
		template.setTitle(request.title().trim());
		template.setBody(request.body().trim());
		template.setEnabled(request.enabled());
		return TemplateResponse.from(templateRepository.saveAndFlush(template));
	}

	/** Variabel yang salah ketik (mis. {nma}) akan tampil apa adanya ke member, jadi ditolak di sini. */
	private static void checkPlaceholders(NotificationType type, String field, String text) {
		Matcher m = NotificationService.PLACEHOLDER.matcher(text);
		while (m.find()) {
			if (!type.placeholders().contains(m.group(1))) {
				throw new FieldValidationException(field, "Variabel " + m.group() + " tidak dikenal. Yang tersedia: "
						+ String.join(", ", type.placeholders().stream().map(p -> "{" + p + "}").toList()));
			}
		}
	}

	// ===== Info klub =====

	@Transactional(readOnly = true)
	public ClubInfoResponse clubInfo() {
		return clubInfoService.find();
	}

	public ClubInfoResponse updateClubInfo(ClubInfoRequest request, MultipartFile logo) {
		ClubInfo info = clubInfoService.entity();
		info.setName(request.name().trim());
		info.setAbout(blankToNull(request.about()));
		info.setWhatsapp(blankToNull(request.whatsapp()));
		info.setPhone(blankToNull(request.phone()));
		info.setEmail(blankToNull(request.email()));
		String instagram = blankToNull(request.instagram());
		info.setInstagram(instagram == null ? null : instagram.replaceFirst("^@", ""));
		info.setAddress(blankToNull(request.address()));
		info.setMapsUrl(blankToNull(request.mapsUrl()));
		if (logo != null && !logo.isEmpty()) {
			String old = info.getLogoUrl();
			info.setLogoUrl(imageStorage.store(logo, ImageStorageService.Folder.CLUB, "image"));
			imageStorage.delete(old);
		}
		return ClubInfoResponse.from(info);
	}

	private static String blankToNull(String s) {
		if (s == null) return null;
		String trimmed = s.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
