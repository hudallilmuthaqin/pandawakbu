package id.pandawa.backend.service;

import java.time.Duration;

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
import id.pandawa.backend.security.AttemptLimiter;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

	private static final String INVALID_LOGIN = "Email / No. Member atau password salah";
	private static final String INACTIVE_ACCOUNT = "Akun Anda tidak aktif. Silakan hubungi pengurus.";

	/** Login gagal: maksimal 5x per akun dan 20x per IP dalam 15 menit. */
	private static final int MAX_FAILS_PER_ACCOUNT = 5;
	private static final int MAX_FAILS_PER_IP = 20;
	private static final Duration FAIL_WINDOW = Duration.ofMinutes(15);
	private static final String TOO_MANY_LOGINS = "Terlalu banyak percobaan login yang gagal.";

	/** Registrasi: maksimal 5 akun baru per IP per jam (mencegah spam akun & unggahan foto). */
	private static final int MAX_REGISTRATIONS_PER_IP = 5;
	private static final Duration REGISTRATION_WINDOW = Duration.ofHours(1);

	private final MemberRepository memberRepository;
	private final PasswordEncoder passwordEncoder;
	private final ImageStorageService imageStorage;
	private final AttemptLimiter attemptLimiter;
	private final ActivityLogger activity;

	@Transactional
	public MemberResponse register(RegisterRequest request, MultipartFile photo, String clientIp) {
		String limitKey = "register:" + clientIp;
		attemptLimiter.check(limitKey, MAX_REGISTRATIONS_PER_IP, REGISTRATION_WINDOW, "Terlalu banyak pendaftaran dari jaringan ini.");
		// Dihitung sebelum cek email, agar pengecekan "email sudah terdaftar" juga ikut dibatasi
		attemptLimiter.record(limitKey, REGISTRATION_WINDOW);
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
		String accountKey = "login:member:" + identifier.toLowerCase();
		String ipKey = "login:ip:" + clientIp;
		attemptLimiter.check(accountKey, MAX_FAILS_PER_ACCOUNT, FAIL_WINDOW, TOO_MANY_LOGINS);
		attemptLimiter.check(ipKey, MAX_FAILS_PER_IP, FAIL_WINDOW, TOO_MANY_LOGINS);

		Member account = memberRepository.findByEmailIgnoreCaseOrMemberNumberIgnoreCase(identifier, identifier).orElse(null);
		Member member = java.util.Optional.ofNullable(account)
				.filter(m -> m.getPasswordHash() != null)
				.filter(m -> passwordEncoder.matches(request.password(), m.getPasswordHash()))
				.orElse(null);
		if (member == null) {
			if (account != null) {
				activity.logFailed(account.getId(), ActivityCategory.LOGIN, "Gagal login (password salah)", null);
			}
			attemptLimiter.record(accountKey, FAIL_WINDOW);
			attemptLimiter.record(ipKey, FAIL_WINDOW);
			throw new BadCredentialsException(INVALID_LOGIN);
		}
		if (member.getStatus() == MemberStatus.INACTIVE) {
			activity.logFailed(member.getId(), ActivityCategory.LOGIN, "Gagal login (akun nonaktif)", null);
			throw new DisabledException(INACTIVE_ACCOUNT);
		}
		attemptLimiter.reset(accountKey);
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
