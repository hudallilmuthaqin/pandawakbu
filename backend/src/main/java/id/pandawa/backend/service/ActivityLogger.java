package id.pandawa.backend.service;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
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
 * <p>
 * Penyimpanan dilakukan oleh antrean latar belakang (satu thread), bukan di thread request: satu request tidak pernah
 * memakai dua koneksi database sekaligus, dan penyimpanan jejak paling banyak memakai SATU koneksi pool berapa pun
 * ramainya request. Antrean dibatasi (bawaan 2000 catatan) agar memori aman di VPS 2 GB; bila penuh, catatan ditulis
 * ke log aplikasi dan request tetap jalan. Saat aplikasi berhenti, sisa antrean diselesaikan dulu (maks. 20 detik).
 * <p>
 * Dulu catatan disimpan di afterCompletion saat koneksi transaksi utama belum dikembalikan ke pool; saat ramai (puncak
 * absensi) 10 request bisa memegang ke-10 koneksi sambil menunggu koneksi kedua, pool macet 30 detik dan request lain
 * gagal (PP-16).
 */
@Component
@Slf4j
public class ActivityLogger implements DisposableBean {

	private final MemberActivityRepository repository;
	/** Transaksi baru untuk setiap catatan: aman dipanggil dari transaksi read-only, dan tidak ikut batal. */
	private final TransactionTemplate newTx;
	/** Antrean penyimpanan; sengaja bukan bean Executor agar tidak menggantikan task executor bawaan Spring Boot. */
	private final Executor executor;

	@Autowired
	public ActivityLogger(MemberActivityRepository repository, PlatformTransactionManager transactionManager,
			@Value("${app.activity-log.queue-capacity:2000}") int queueCapacity) {
		this(repository, transactionManager, newQueue(queueCapacity));
	}

	/** Untuk test: executor bisa diganti (mis. langsung jalan di thread pemanggil). */
	ActivityLogger(MemberActivityRepository repository, PlatformTransactionManager transactionManager, Executor executor) {
		this.repository = repository;
		this.newTx = new TransactionTemplate(transactionManager);
		this.newTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
		this.executor = executor;
	}

	private static ExecutorService newQueue(int capacity) {
		return new ThreadPoolExecutor(1, 1, 0, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(capacity), r -> {
			Thread t = new Thread(r, "activity-log");
			t.setDaemon(true);
			return t;
		}, new ThreadPoolExecutor.AbortPolicy());
	}

	/** Selesaikan sisa antrean sebelum aplikasi berhenti (dipanggil sebelum pool koneksi ditutup). */
	@Override
	public void destroy() throws InterruptedException {
		if (executor instanceof ExecutorService queue) {
			queue.shutdown();
			if (!queue.awaitTermination(20, TimeUnit.SECONDS)) {
				log.warn("Sisa antrean jejak aktivitas tidak sempat tersimpan: {} catatan", queue.shutdownNow().size());
			}
		}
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
	 * Data catatan (termasuk IP & perangkat dari request) disiapkan di thread request, penyimpanannya di antrean.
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
					if (failed || status == STATUS_COMMITTED) enqueue(a);
				}
			});
		} else {
			enqueue(a);
		}
	}

	private void enqueue(MemberActivity a) {
		try {
			executor.execute(() -> insert(a));
		} catch (RejectedExecutionException e) {
			// Antrean penuh (database sangat lambat / mati): jangan menahan request; jejak ditulis ke log aplikasi
			log.warn("Antrean jejak aktivitas penuh, tidak tersimpan: member={} kategori={} judul={} gagal={}",
					a.getMemberId(), a.getCategory(), a.getTitle(), a.isFailed());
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
