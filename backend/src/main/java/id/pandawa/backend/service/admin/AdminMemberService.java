package id.pandawa.backend.service.admin;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.service.ActivityLogger;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.admin.AdminMemberDtos.ApproveRequest;
import id.pandawa.backend.dto.admin.AdminMemberDtos.MemberDetail;
import id.pandawa.backend.dto.admin.AdminMemberDtos.MemberRow;
import id.pandawa.backend.dto.admin.AdminMemberDtos.UpdateRequest;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.service.ImageStorageService;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminMemberService {

	private static final ZoneId JAKARTA = ZoneId.of("Asia/Jakarta");

	private final MemberRepository memberRepository;
	private final EventRegistrationRepository registrationRepository;
	private final ImageStorageService imageStorage;
	private final PasswordEncoder passwordEncoder;
	private final NotificationService notificationService;
	private final ActivityLogger activity;

	public Page<MemberRow> search(String q, MemberStatus status, MemberCategory category, Pageable pageable) {
		return memberRepository.adminSearch(status, category, q == null ? "" : q.trim(), pageable).map(MemberRow::from);
	}

	public MemberDetail detail(Long id) {
		return MemberDetail.from(find(id), registrationRepository.countByMemberId(id));
	}

	/** Setujui pendaftaran member: status ACTIVE, kategori dari admin, No. Member & masa berlaku otomatis. */
	@Transactional
	public MemberDetail approve(Long id, ApproveRequest request) {
		Member member = find(id);
		member.setStatus(MemberStatus.ACTIVE);
		member.setCategory(request.category());
		boolean firstApproval = member.getMemberNumber() == null;
		if (firstApproval) {
			member.setMemberNumber(nextMemberNumber(member));
		}
		member.setValidUntil(request.validUntil() != null ? request.validUntil() : defaultValidUntil());
		if (firstApproval) {
			notificationService.memberApproved(member);
		}
		activity.log(member.getId(), ActivityCategory.AKUN, "Disetujui admin",
				"Kategori " + request.category() + " · berlaku s/d " + member.getValidUntil() + " · No. " + member.getMemberNumber());
		return MemberDetail.from(member, registrationRepository.countByMemberId(id));
	}

	@Transactional
	public MemberDetail update(Long id, UpdateRequest request) {
		Member member = find(id);

		String email = request.email().trim().toLowerCase();
		if (memberRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
			throw new FieldValidationException("email", "Email sudah dipakai member lain");
		}
		if (request.status() == MemberStatus.ACTIVE && request.category() == null) {
			throw new FieldValidationException("category", "Member aktif harus punya kategori");
		}

		member.setFullName(request.fullName().trim());
		member.setAddress(blankToNull(request.address()));
		member.setPhone(blankToNull(request.phone()));
		member.setBirthDate(request.birthDate());
		member.setEmail(email);
		member.setOriginRegion(blankToNull(request.originRegion()));
		member.setGender(request.gender());
		member.setCategory(request.category());
		if (request.status() == MemberStatus.INACTIVE && member.getStatus() != MemberStatus.INACTIVE) {
			// Dinonaktifkan: semua sesi login member ini langsung berakhir
			member.setTokenVersion(member.getTokenVersion() + 1);
		}
		member.setStatus(request.status());
		// No. Member hanya dibuat sistem: sekali dibuat (saat pertama kali aktif) tidak berubah lagi
		boolean firstApproval = member.getMemberNumber() == null && request.status() == MemberStatus.ACTIVE;
		if (firstApproval) {
			member.setMemberNumber(nextMemberNumber(member));
		}
		member.setValidUntil(request.validUntil());
		member.setShowEmail(request.showEmail());
		member.setShowPhone(request.showPhone());
		if (firstApproval) {
			notificationService.memberApproved(member);
		}
		return MemberDetail.from(member, registrationRepository.countByMemberId(id));
	}

	@Transactional
	public MemberDetail updatePhoto(Long id, MultipartFile photo) {
		Member member = find(id);
		String oldPhoto = member.getPhotoUrl();
		String newPhoto = imageStorage.store(photo, ImageStorageService.Folder.MEMBERS, "photo");
		member.setPhotoUrl(newPhoto);
		try {
			memberRepository.saveAndFlush(member);
		} catch (RuntimeException e) {
			imageStorage.delete(newPhoto);
			throw e;
		}
		imageStorage.delete(oldPhoto);
		return MemberDetail.from(member, registrationRepository.countByMemberId(id));
	}

	/** Password direset admin: semua sesi login member ini langsung berakhir. */
	@Transactional
	public void setPassword(Long id, String newPassword) {
		Member member = find(id);
		member.setPasswordHash(passwordEncoder.encode(newPassword));
		member.setTokenVersion(member.getTokenVersion() + 1);
		activity.log(member.getId(), ActivityCategory.PROFIL, "Password direset admin", "Semua sesi login berakhir");
	}

	/** Hapus member beserta pendaftaran event-nya (ON DELETE CASCADE) dan fotonya. */
	@Transactional
	public void delete(Long id) {
		Member member = find(id);
		String photo = member.getPhotoUrl();
		memberRepository.delete(member);
		memberRepository.flush();
		imageStorage.delete(photo);
	}

	private static final DateTimeFormatter APPROVED_DATE = DateTimeFormatter.ofPattern("ddMMyyyy");
	private static final DateTimeFormatter BIRTH_DATE = DateTimeFormatter.ofPattern("ddMMyy");

	/**
	 * PDW + tanggal disetujui (DDMMYYYY) + tanggal lahir (DDMMYY, 000000 kalau belum diisi) + nomor urut 3 digit yang terus naik.
	 * Contoh: disetujui 2 Nov 2026, lahir 3 Sep 1993, member ke-1 -> PDW02112026030993001.
	 */
	private String nextMemberNumber(Member member) {
		return "PDW" + LocalDate.now(JAKARTA).format(APPROVED_DATE) + (member.getBirthDate() == null ? "000000" : member.getBirthDate().format(BIRTH_DATE))
				+ String.format("%03d", memberRepository.nextMemberSequence());
	}

	/** Masa berlaku bawaan: sampai akhir tahun depan. */
	private static LocalDate defaultValidUntil() {
		return LocalDate.of(LocalDate.now(JAKARTA).getYear() + 1, 12, 31);
	}

	private Member find(Long id) {
		return memberRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
	}

	private static String blankToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}
}
