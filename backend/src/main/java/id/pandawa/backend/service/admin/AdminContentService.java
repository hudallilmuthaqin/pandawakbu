package id.pandawa.backend.service.admin;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.admin.AdminContentDtos.Dashboard;
import id.pandawa.backend.dto.admin.AdminContentDtos.NewsDetail;
import id.pandawa.backend.dto.admin.AdminContentDtos.NewsRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.PositionRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.HolderInput;
import id.pandawa.backend.dto.admin.AdminContentDtos.PositionResponse;
import id.pandawa.backend.dto.admin.AdminContentDtos.SponsorRequest;
import id.pandawa.backend.dto.admin.AdminContentDtos.SponsorResponse;
import id.pandawa.backend.dto.admin.AdminMemberDtos.MemberRow;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.News;
import id.pandawa.backend.model.OrgHolder;
import id.pandawa.backend.model.OrgPosition;
import id.pandawa.backend.model.Sponsor;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.repository.NewsRepository;
import id.pandawa.backend.repository.OrgPositionRepository;
import id.pandawa.backend.repository.SponsorRepository;
import id.pandawa.backend.service.ImageStorageService;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

/** Panel admin: Dashboard, Informasi, Struktur Organisasi, dan Sponsor. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminContentService {

	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	private final MemberRepository memberRepository;
	private final EventRepository eventRepository;
	private final EventRegistrationRepository registrationRepository;
	private final NewsRepository newsRepository;
	private final OrgPositionRepository orgPositionRepository;
	private final SponsorRepository sponsorRepository;
	private final ImageStorageService imageStorage;
	private final NotificationService notificationService;

	// ===== Dashboard =====

	public Dashboard dashboard() {
		return new Dashboard(
				memberRepository.count(),
				memberRepository.countByStatus(MemberStatus.PENDING),
				memberRepository.countByStatus(MemberStatus.ACTIVE),
				memberRepository.countByStatus(MemberStatus.INACTIVE),
				eventRepository.countByEndDateGreaterThanEqual(LocalDate.now(JAKARTA)),
				registrationRepository.count(),
				newsRepository.count(),
				sponsorRepository.count(),
				memberRepository.findTop5ByStatusOrderByCreatedAtDesc(MemberStatus.PENDING).stream().map(MemberRow::from).toList());
	}

	// ===== Informasi =====

	public Page<NewsDetail> searchNews(String q, Pageable pageable) {
		LocalDate today = LocalDate.now(JAKARTA);
		return newsRepository.findByTitleContainingIgnoreCase(q == null ? "" : q.trim(), pageable)
				.map(n -> NewsDetail.from(n, today));
	}

	public NewsDetail newsDetail(Long id) {
		return NewsDetail.from(findNews(id), LocalDate.now(JAKARTA));
	}

	@Transactional
	public NewsDetail createNews(NewsRequest request, MultipartFile image) {
		News news = new News();
		applyNews(news, request);
		news.setPublishedAt(Instant.now());
		if (image != null && !image.isEmpty()) {
			news.setImageUrl(imageStorage.store(image, ImageStorageService.Folder.NEWS, "image"));
		}
		News saved = newsRepository.save(news);
		notificationService.newsPublished(saved);
		return NewsDetail.from(saved, LocalDate.now(JAKARTA));
	}

	@Transactional
	public NewsDetail updateNews(Long id, NewsRequest request, MultipartFile image) {
		News news = findNews(id);
		applyNews(news, request);
		String oldImage = news.getImageUrl();
		if (image != null && !image.isEmpty()) {
			news.setImageUrl(imageStorage.store(image, ImageStorageService.Folder.NEWS, "image"));
			imageStorage.delete(oldImage);
		} else if (request.removeImage()) {
			news.setImageUrl(null);
			imageStorage.delete(oldImage);
		}
		return NewsDetail.from(news, LocalDate.now(JAKARTA));
	}

	@Transactional
	public void deleteNews(Long id) {
		News news = findNews(id);
		String image = news.getImageUrl();
		newsRepository.delete(news);
		newsRepository.flush();
		imageStorage.delete(image);
	}

	private void applyNews(News news, NewsRequest request) {
		if (request.endDate() != null && request.endDate().isBefore(request.startDate())) {
			throw new FieldValidationException("endDate", "Tanggal selesai tidak boleh sebelum tanggal mulai");
		}
		news.setTitle(request.title().trim());
		news.setSummary(blankToNull(request.summary()));
		news.setContent(blankToNull(request.content()));
		news.setStartDate(request.startDate());
		news.setEndDate(request.endDate());
	}

	private News findNews(Long id) {
		return newsRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Informasi tidak ditemukan"));
	}

	// ===== Struktur Organisasi =====

	public List<String> periods() {
		return orgPositionRepository.findPeriods();
	}

	public List<PositionResponse> positions(String period) {
		return orgPositionRepository.findByPeriodOrderByRowNoAscColNoAsc(period).stream().map(PositionResponse::from).toList();
	}

	@Transactional
	public PositionResponse createPosition(PositionRequest request, List<MultipartFile> photos) {
		OrgPosition position = new OrgPosition();
		List<String> obsolete = applyPosition(position, request, null, photos);
		OrgPosition saved = orgPositionRepository.save(position);
		obsolete.forEach(imageStorage::delete);
		return PositionResponse.from(saved);
	}

	@Transactional
	public PositionResponse updatePosition(Long id, PositionRequest request, List<MultipartFile> photos) {
		OrgPosition position = findPosition(id);
		List<String> obsolete = applyPosition(position, request, id, photos);
		orgPositionRepository.flush();
		obsolete.forEach(imageStorage::delete);
		return PositionResponse.from(position);
	}

	@Transactional
	public void deletePosition(Long id) {
		OrgPosition position = findPosition(id);
		List<String> photos = position.getHolders().stream().map(OrgHolder::getPhotoUrl).filter(Objects::nonNull).toList();
		orgPositionRepository.delete(position);
		orgPositionRepository.flush();
		photos.forEach(imageStorage::delete);
	}

	/** Isi jabatan dari form; kembalikan URL foto lama yang sudah tidak dipakai (dihapus setelah tersimpan). */
	private List<String> applyPosition(OrgPosition position, PositionRequest request, Long id, List<MultipartFile> photos) {
		if (orgPositionRepository.slotTaken(request.period(), request.rowNo(), request.colNo(), id)) {
			throw new FieldValidationException("colNo",
					"Baris " + request.rowNo() + " kolom " + request.colNo() + " sudah dipakai jabatan lain");
		}
		List<MultipartFile> files = photos == null ? List.of() : photos;
		List<HolderInput> inputs = request.holders();

		// Validasi indeks foto dulu supaya tidak ada file tersimpan untuk request yang ditolak.
		Set<Integer> usedIndexes = new HashSet<>();
		for (int i = 0; i < inputs.size(); i++) {
			Integer index = inputs.get(i).photoIndex();
			if (index != null && (index < 0 || index >= files.size() || files.get(index).isEmpty() || !usedIndexes.add(index))) {
				throw new FieldValidationException("holders", "Foto pengurus ke-" + (i + 1) + " tidak terkirim, coba pilih ulang");
			}
		}

		position.setPeriod(request.period().trim());
		position.setRowNo(request.rowNo());
		position.setColNo(request.colNo());
		position.setTitle(request.title().trim());

		Map<Long, OrgHolder> existing = new HashMap<>();
		position.getHolders().forEach(h -> existing.put(h.getId(), h));
		List<String> obsolete = new ArrayList<>();
		List<OrgHolder> next = new ArrayList<>();
		for (int i = 0; i < inputs.size(); i++) {
			HolderInput input = inputs.get(i);
			OrgHolder holder = input.id() == null ? null : existing.remove(input.id());
			if (holder == null) {
				holder = new OrgHolder();
				holder.setPosition(position);
			}
			holder.setSortOrder(i);
			holder.setName(input.name().trim());
			if (input.photoIndex() != null) {
				String url = imageStorage.store(files.get(input.photoIndex()), ImageStorageService.Folder.ORG, "holders");
				if (holder.getPhotoUrl() != null) obsolete.add(holder.getPhotoUrl());
				holder.setPhotoUrl(url);
			} else if (input.removePhoto() && holder.getPhotoUrl() != null) {
				obsolete.add(holder.getPhotoUrl());
				holder.setPhotoUrl(null);
			}
			next.add(holder);
		}
		existing.values().stream().map(OrgHolder::getPhotoUrl).filter(Objects::nonNull).forEach(obsolete::add);
		position.getHolders().clear();
		position.getHolders().addAll(next);
		return obsolete;
	}

	private OrgPosition findPosition(Long id) {
		return orgPositionRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Jabatan tidak ditemukan"));
	}

	// ===== Sponsor =====

	public List<SponsorResponse> sponsors() {
		return sponsorRepository.findAllByOrderBySortOrderAscNameAsc().stream().map(SponsorResponse::from).toList();
	}

	@Transactional
	public SponsorResponse createSponsor(SponsorRequest request, MultipartFile logo) {
		if (logo == null || logo.isEmpty()) {
			throw new FieldValidationException("image", "Logo sponsor wajib diunggah");
		}
		Sponsor sponsor = new Sponsor();
		applySponsor(sponsor, request);
		sponsor.setLogoUrl(imageStorage.store(logo, ImageStorageService.Folder.SPONSORS, "image"));
		return SponsorResponse.from(sponsorRepository.save(sponsor));
	}

	@Transactional
	public SponsorResponse updateSponsor(Long id, SponsorRequest request, MultipartFile logo) {
		Sponsor sponsor = findSponsor(id);
		applySponsor(sponsor, request);
		if (logo != null && !logo.isEmpty()) {
			String oldLogo = sponsor.getLogoUrl();
			sponsor.setLogoUrl(imageStorage.store(logo, ImageStorageService.Folder.SPONSORS, "image"));
			imageStorage.delete(oldLogo);
		}
		return SponsorResponse.from(sponsor);
	}

	@Transactional
	public void deleteSponsor(Long id) {
		Sponsor sponsor = findSponsor(id);
		String logo = sponsor.getLogoUrl();
		sponsorRepository.delete(sponsor);
		sponsorRepository.flush();
		imageStorage.delete(logo);
	}

	private void applySponsor(Sponsor sponsor, SponsorRequest request) {
		sponsor.setName(request.name().trim());
		sponsor.setWebsiteUrl(blankToNull(request.websiteUrl()));
		sponsor.setSortOrder(request.sortOrder());
		sponsor.setActive(request.active());
		String whatsapp = normalizeWhatsapp(request.whatsappNumber());
		sponsor.setWhatsappNumber(whatsapp);
		// Teks popup hanya disimpan bila WhatsApp aktif, supaya data tidak menggantung
		sponsor.setPromoBadge(whatsapp == null ? null : blankToNull(request.promoBadge()));
		sponsor.setPromoTitle(whatsapp == null ? null : blankToNull(request.promoTitle()));
		sponsor.setPromoMessage(whatsapp == null ? null : blankToNull(request.promoMessage()));
		sponsor.setWhatsappText(whatsapp == null ? null : blankToNull(request.whatsappText()));
	}

	/** 0812-3456-7890 / +62 812... / 62812... -> 628123456789; kosong -> null. */
	static String normalizeWhatsapp(String raw) {
		if (raw == null || raw.isBlank()) return null;
		String digits = raw.replaceAll("\\D", "");
		if (digits.startsWith("0")) digits = "62" + digits.substring(1);
		else if (digits.startsWith("8")) digits = "62" + digits;
		if (!digits.startsWith("62") || digits.length() < 10 || digits.length() > 15) {
			throw new FieldValidationException("whatsappNumber", "Nomor WhatsApp tidak valid, contoh: 0812 3456 7890");
		}
		return digits;
	}

	private Sponsor findSponsor(Long id) {
		return sponsorRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Sponsor tidak ditemukan"));
	}

	private static String blankToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
