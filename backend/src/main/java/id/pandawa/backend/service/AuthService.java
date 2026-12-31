package id.pandawa.backend.service;

import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.LoginRequest;
import id.pandawa.backend.dto.MemberResponse;
import id.pandawa.backend.dto.RegisterRequest;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.security.LoginThrottle;
import id.pandawa.backend.security.LoginThrottle.Area;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

	private static final String INVALID_LOGIN = "Email / No. Member atau password salah";
	private static final String INACTIVE_ACCOUNT = "Akun Anda tidak aktif. Silakan hubungi pengurus.";

	// Batas login gagal & registrasi: lihat LoginThrottle (PP-06)

	private final MemberRepository memberRepository;
	private final PasswordEncoder passwordEncoder;
	private final ImageStorageService imageStorage;
	private final LoginThrottle loginThrottle;
	private final ActivityLogger activity;

	@Transactional
	public MemberResponse register(RegisterRequest request, MultipartFile photo, String clientIp) {
		// Dihitung sebelum cek email, agar pengecekan "email sudah terdaftar" juga ikut dibatasi
		loginThrottle.registrationAttempt(clientIp);
		if (!request.password().equals(request.confirmPassword())) {
			throw new FieldValidationException("confirmPassword", "Konfirmasi password tidak sama");
		}
		String email = request.email().trim().toLowerCase();
		if (memberRepository.existsByEmailIgnoreCase(email)) {
			throw new ConflictException("Email sudah terdaftar");
		}

		Member member = new Member();
		member.setFullName(request.fullName().trim());
		member.setAddress(blankToNull(request.address()));
		member.setPhone(blankToNull(request.phone()));
		member.setBirthDate(request.birthDate());
		member.setOriginRegion(blankToNull(request.originRegion()));
		member.setGender(request.gender());
		member.setEmail(email);
		member.setPasswordHash(passwordEncoder.encode(request.password()));
		// Kategori (Atlet/Pelatih/Pengurus) dikosongkan; ditetapkan admin saat menyetujui pendaftaran
		member.setCategory(null);

		// Foto opsional saat registrasi; bisa ditambahkan belakangan dari Edit Profil
		String photoUrl = photo == null || photo.isEmpty() ? null : imageStorage.storeMemberPhoto(photo);
		member.setPhotoUrl(photoUrl);
		try {
			Member saved = memberRepository.saveAndFlush(member);
			activity.logInCurrentTransaction(saved.getId(), ActivityCategory.AKUN, "Mendaftar akun", "Menunggu persetujuan admin");
			return MemberResponse.from(saved);
		} catch (RuntimeException e) {
			imageStorage.delete(photoUrl);
			throw e;
		}
	}

	private static String blankToNull(String value) {
		if (value == null) return null;
		String trimmed = value.trim();
		return trimmed.isEmpty() ? null : trimmed;
	}

	/**
	 * Member berstatus PENDING tetap boleh login, tapi hanya bisa melihat profilnya sendiri & konten umum
	 * sampai disetujui. Akun nonaktif mendapat pesan "tidak aktif" hanya bila passwordnya benar; bila password
	 * salah tetap pesan umum, agar status akun tidak bocor ke orang yang tidak tahu passwordnya.
	 */
	public Member authenticate(LoginRequest request, String clientIp) {
		String identifier = request.identifier().trim();
		Member account = memberRepository.findByEmailIgnoreCaseOrMemberNumberIgnoreCase(identifier, identifier).orElse(null);
		// Akun yang ada dihitung per id (email & No. Member berbagi hitungan); yang tidak ada per teks yang diketik
		String accountKey = account != null ? "id:" + account.getId() : "name:" + identifier.toLowerCase();
		loginThrottle.checkLogin(Area.MEMBER, accountKey, clientIp);

		Member member = java.util.Optional.ofNullable(account)
				.filter(m -> m.getPasswordHash() != null)
				.filter(m -> passwordEncoder.matches(request.password(), m.getPasswordHash()))
				.orElse(null);
		if (member == null) {
			if (account != null) {
				activity.logFailed(account.getId(), ActivityCategory.LOGIN, "Gagal login (password salah)", null);
			}
			loginThrottle.loginFailed(Area.MEMBER, accountKey, clientIp);
			throw new BadCredentialsException(INVALID_LOGIN);
		}
		if (member.getStatus() == MemberStatus.INACTIVE) {
			activity.logFailed(member.getId(), ActivityCategory.LOGIN, "Gagal login (akun nonaktif)", null);
			throw new DisabledException(INACTIVE_ACCOUNT);
		}
		loginThrottle.loginSucceeded(Area.MEMBER, accountKey, clientIp);
		activity.log(member.getId(), ActivityCategory.LOGIN, "Login", null);
		return member;
	}

	/** Logout: versi sesi dinaikkan sehingga token ini (dan sesi di perangkat lain) tidak berlaku lagi. */
	@Transactional
	public void logout(Long memberId, Integer tokenVersion) {
		memberRepository.findById(memberId)
				.filter(m -> tokenVersion != null && m.getTokenVersion() == tokenVersion)
				.ifPresent(m -> m.setTokenVersion(m.getTokenVersion() + 1));
	}

	public MemberResponse currentMember(Long memberId) {
		return memberRepository.findById(memberId)
				.map(MemberResponse::from)
				.orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
	}
}
