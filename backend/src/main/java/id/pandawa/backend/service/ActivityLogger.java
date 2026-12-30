package id.pandawa.backend.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.model.MemberActivity;
import id.pandawa.backend.repository.MemberActivityRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;

/**
 * Pencatat jejak aktivitas member (menu Audit). Disimpan di transaksi sendiri agar tetap tercatat walau aksi
 * utamanya gagal (mis. salah password), dan kegagalan mencatat tidak pernah menggagalkan aksi utama.
 */
@Component
@Slf4j
public class ActivityLogger {

	private final MemberActivityRepository repository;
	/** Transaksi baru untuk setiap catatan: aman dipanggil dari transaksi read-only, dan tidak ikut batal. */
	private final TransactionTemplate newTx;

	public ActivityLogger(MemberActivityRepository repository, PlatformTransactionManager transactionManager) {
		this.repository = repository;
		this.newTx = new TransactionTemplate(transactionManager);
		this.newTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
	}

	public void log(Long memberId, ActivityCategory category, String title, String detail) {
		save(memberId, category, title, detail, false);
	}

	/** Percobaan gagal (mis. salah password); tetap tercatat walau aksi utamanya ditolak. */
	public void logFailed(Long memberId, ActivityCategory category, String title, String detail) {
		save(memberId, category, title, detail, true);
	}

	/**
	 * Catat di transaksi yang sedang berjalan; dipakai bila membernya baru dibuat di transaksi ini
	 * (belum terlihat oleh transaksi lain, mis. saat mendaftar akun).
	 */
	public void logInCurrentTransaction(Long memberId, ActivityCategory category, String title, String detail) {
		if (memberId == null) return;
		repository.save(build(memberId, category, title, detail, false));
	}

	/**
	 * Simpan SETELAH transaksi utama selesai. Menyimpan di transaksi terpisah saat transaksi utama masih berjalan bisa
	 * deadlock: transaksi utama mengunci baris member (mis. ubah profil), lalu insert jejak di transaksi lain menunggu
	 * kunci baris yang sama (foreign key) - keduanya saling menunggu selamanya dan koneksi database habis.
	 * Aktivitas biasa hanya dicatat bila transaksinya berhasil; percobaan gagal tetap dicatat walau dibatalkan.
	 */
	private void save(Long memberId, ActivityCategory category, String title, String detail, boolean failed) {
		if (memberId == null) return;
		MemberActivity a;
		try {
			a = build(memberId, category, title, detail, failed);
		} catch (RuntimeException e) {
			log.warn("Gagal menyiapkan aktivitas member {}: {}", memberId, e.getMessage());
			return;
		}
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCompletion(int status) {
					if (failed || status == STATUS_COMMITTED) insert(a);
				}
			});
		} else {
			insert(a);
		}
	}

	private void insert(MemberActivity a) {
		try {
			newTx.executeWithoutResult(status -> repository.save(a));
		} catch (RuntimeException e) {
			// Gagal mencatat tidak boleh menggagalkan aksi member
			log.warn("Gagal mencatat aktivitas member {}: {}", a.getMemberId(), e.getMessage());
		}
	}

	private static MemberActivity build(Long memberId, ActivityCategory category, String title, String detail, boolean failed) {
		MemberActivity a = new MemberActivity();
		a.setMemberId(memberId);
		a.setCategory(category);
		a.setTitle(cut(title, 150));
		a.setDetail(cut(detail, 300));
		a.setFailed(failed);
		HttpServletRequest request = currentRequest();
		if (request != null) {
			a.setIp(cut(request.getRemoteAddr(), 64));
			a.setDevice(cut(device(request.getHeader("User-Agent")), 120));
		}
		return a;
	}

	private static HttpServletRequest currentRequest() {
		return RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs ? attrs.getRequest() : null;
	}

	/** Ringkas User-Agent jadi "iPhone · Safari" / "Android · Chrome" / "Windows · Edge". */
	static String device(String ua) {
		if (ua == null || ua.isBlank()) return null;
		String os = ua.contains("iPhone") ? "iPhone" : ua.contains("iPad") ? "iPad" : ua.contains("Android") ? "Android"
				: ua.contains("Mac OS X") ? "Mac" : ua.contains("Windows") ? "Windows" : ua.contains("Linux") ? "Linux" : "Perangkat lain";
		String browser = ua.contains("Edg/") ? "Edge" : ua.contains("OPR/") ? "Opera" : ua.contains("SamsungBrowser") ? "Samsung Internet"
				: ua.contains("CriOS") || ua.contains("Chrome/") ? "Chrome" : ua.contains("FxiOS") || ua.contains("Firefox/") ? "Firefox"
						: ua.contains("Safari/") ? "Safari" : "Browser lain";
		return os + " · " + browser;
	}

	private static String cut(String s, int max) {
		if (s == null) return null;
		return s.length() <= max ? s : s.substring(0, max);
	}
}
