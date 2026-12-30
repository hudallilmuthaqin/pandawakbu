package id.pandawa.backend.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.ChangePasswordRequest;
import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.UpdateProfileRequest;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

/** Member mengubah profilnya sendiri. Kategori, status, dan No. Member tetap hanya bisa diubah admin. */
@Service
@RequiredArgsConstructor
public class ProfileService {

	private final MemberRepository memberRepository;
	private final ImageStorageService imageStorage;
	private final PasswordEncoder passwordEncoder;
	private final ActivityLogger activity;

	@Transactional
	public MemberResponse update(Long memberId, UpdateProfileRequest request, MultipartFile photo) {
		Member member = memberRepository.findById(memberId)
				.orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));

		String email = request.email().trim().toLowerCase();
		if (!email.equalsIgnoreCase(member.getEmail())) {
			// Email dipakai untuk login: menggantinya harus dikonfirmasi dengan password
			if (request.currentPassword() == null || request.currentPassword().isBlank()) {
				throw new FieldValidationException("currentPassword", "Masukkan password Anda untuk mengganti email");
			}
			if (member.getPasswordHash() == null || !passwordEncoder.matches(request.currentPassword(), member.getPasswordHash())) {
				throw new FieldValidationException("currentPassword", "Password salah");
			}
			if (memberRepository.existsByEmailIgnoreCaseAndIdNot(email, memberId)) {
				throw new ConflictException("Email sudah dipakai member lain");
			}
		}

		member.setFullName(request.fullName().trim());
		member.setBirthDate(request.birthDate());
		String origin = request.originRegion() == null ? "" : request.originRegion().trim();
		member.setOriginRegion(origin.isEmpty() ? null : origin);
		// Kuota drilling dihitung per jenis kelamin: sekali terisi hanya admin yang bisa mengubahnya,
		// supaya kuota yang penuh tidak bisa dilewati dengan mengganti jenis kelamin lalu mendaftar
		if (request.gender() != null && member.getGender() != null && request.gender() != member.getGender()) {
			throw new FieldValidationException("gender", "Jenis kelamin hanya bisa diubah admin. Hubungi pengurus kalau datanya salah.");
		}
		if (request.gender() != null) {
			member.setGender(request.gender());
		}
		member.setEmail(email);
		String phone = request.phone() == null ? "" : request.phone().trim();
		member.setPhone(phone.isEmpty() ? null : phone);
		member.setShowEmail(request.showEmail());
		member.setShowPhone(request.showPhone());
		member.setShowBirthDate(request.showBirthDate());

		// Foto opsional: hanya diganti kalau member memilih foto baru
		String oldPhoto = member.getPhotoUrl();
		String newPhoto = photo == null || photo.isEmpty() ? null : imageStorage.storeMemberPhoto(photo);
		if (newPhoto != null) {
			member.setPhotoUrl(newPhoto);
		}

		try {
			MemberResponse saved = MemberResponse.from(memberRepository.saveAndFlush(member));
			activity.log(memberId, ActivityCategory.PROFIL, "Mengubah profil", photo != null && !photo.isEmpty() ? "Termasuk foto profil" : null);
			if (newPhoto != null) {
				imageStorage.delete(oldPhoto);
			}
			return saved;
		} catch (RuntimeException e) {
			imageStorage.delete(newPhoto);
			throw e;
		}
	}

	/**
	 * Ganti password sendiri. Versi sesi dinaikkan agar semua perangkat lain keluar;
	 * controller langsung memberi token baru untuk perangkat yang sedang dipakai.
	 */
	@Transactional
	public Member changePassword(Long memberId, ChangePasswordRequest request) {
		Member member = memberRepository.findById(memberId)
				.orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		if (member.getPasswordHash() == null || !passwordEncoder.matches(request.currentPassword(), member.getPasswordHash())) {
			throw new FieldValidationException("currentPassword", "Password saat ini salah");
		}
		if (passwordEncoder.matches(request.newPassword(), member.getPasswordHash())) {
			throw new FieldValidationException("newPassword", "Password baru harus berbeda dari password saat ini");
		}
		member.setPasswordHash(passwordEncoder.encode(request.newPassword()));
		member.setTokenVersion(member.getTokenVersion() + 1);
		activity.log(memberId, ActivityCategory.PROFIL, "Mengganti password", "Sesi di perangkat lain berakhir");
		return member;
	}
}
