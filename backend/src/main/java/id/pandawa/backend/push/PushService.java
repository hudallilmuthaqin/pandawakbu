package id.pandawa.backend.push;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.model.PushSubscription;
import id.pandawa.backend.model.PushVapidKey;
import id.pandawa.backend.repository.PushSubscriptionRepository;
import id.pandawa.backend.repository.PushVapidKeyRepository;
import id.pandawa.backend.security.SecretCipher;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;

/**
 * Notifikasi di layar HP lewat Web Push. Setiap notifikasi lonceng juga dikirim ke semua perangkat member
 * yang sudah mengizinkan notifikasi; perangkat yang sudah tidak berlaku (404/410) otomatis dihapus.
 */
@Service
@Slf4j
public class PushService {

	/** Hanya layanan push resmi browser; mencegah server dipakai mengirim request ke alamat sembarang. */
	private static final List<String> ALLOWED_HOST_SUFFIXES = List.of(
			".googleapis.com", ".mozilla.com", ".mozaws.net", ".push.apple.com", ".notify.windows.com");

	public record PushMessage(Long memberId, String title, String body, String url, String tag) {
	}

	private record Vapid(String publicKey, ECPrivateKey privateKey) {
	}

	private final PushSubscriptionRepository subscriptionRepository;
	private final PushVapidKeyRepository keyRepository;
	private final SecretCipher secretCipher;
	private final String subject;
	/** Kunci VAPID dari env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY); kosong = pakai kunci di database (terenkripsi). */
	private final String configuredPublicKey;
	private final String configuredPrivateKey;
	private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
	private final ExecutorService executor = Executors.newFixedThreadPool(4, r -> {
		Thread t = new Thread(r, "web-push");
		t.setDaemon(true);
		return t;
	});
	private volatile Vapid vapid;

	public PushService(PushSubscriptionRepository subscriptionRepository, PushVapidKeyRepository keyRepository,
			SecretCipher secretCipher,
			@Value("${app.push.subject:}") String subject, @Value("${app.origins.member:}") String origins,
			@Value("${app.push.vapid-public-key:}") String vapidPublicKey,
			@Value("${app.push.vapid-private-key:}") String vapidPrivateKey) {
		this.subscriptionRepository = subscriptionRepository;
		this.keyRepository = keyRepository;
		this.secretCipher = secretCipher;
		this.subject = resolveSubject(subject, origins);
		this.configuredPublicKey = vapidPublicKey == null ? "" : vapidPublicKey.trim();
		this.configuredPrivateKey = vapidPrivateKey == null ? "" : vapidPrivateKey.trim();
		if (configuredPublicKey.isEmpty() != configuredPrivateKey.isEmpty()) {
			throw new IllegalStateException("VAPID_PUBLIC_KEY dan VAPID_PRIVATE_KEY harus diisi keduanya atau dikosongkan keduanya");
		}
		if (!configuredPublicKey.isEmpty()) {
			// Validasi saat start agar kunci yang salah ketik langsung ketahuan
			vapid = fromConfig(configuredPublicKey, configuredPrivateKey);
		}
	}

	private static Vapid fromConfig(String publicKey, String privateKey) {
		try {
			WebPushCrypto.publicFromRaw(WebPushCrypto.unb64(publicKey));
			return new Vapid(WebPushCrypto.b64(WebPushCrypto.unb64(publicKey)),
					WebPushCrypto.privateFromRaw(WebPushCrypto.unb64(privateKey)));
		} catch (GeneralSecurityException | IllegalArgumentException e) {
			throw new IllegalStateException("VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY tidak valid (harus base64url P-256)", e);
		}
	}

	@PreDestroy
	void shutdown() {
		executor.shutdown();
	}

	// ===== Langganan =====

	public String publicKey() {
		return vapid().publicKey();
	}

	/** Simpan / perbarui langganan perangkat; endpoint yang sama dipindah ke member yang sedang login. */
	public void subscribe(Long memberId, String endpoint, String p256dh, String auth, String userAgent) {
		validateEndpoint(endpoint);
		try {
			if (WebPushCrypto.unb64(p256dh).length != 65 || WebPushCrypto.unb64(auth).length != 16) throw new IllegalArgumentException();
		} catch (IllegalArgumentException e) {
			throw new FieldValidationException("keys", "Kunci langganan notifikasi tidak valid");
		}
		PushSubscription s = subscriptionRepository.findByEndpoint(endpoint).orElseGet(PushSubscription::new);
		s.setMemberId(memberId);
		s.setEndpoint(endpoint);
		s.setP256dh(p256dh);
		s.setAuth(auth);
		s.setUserAgent(userAgent == null ? null : userAgent.substring(0, Math.min(300, userAgent.length())));
		try {
			subscriptionRepository.save(s);
		} catch (DataIntegrityViolationException e) {
			// Dua permintaan bersamaan untuk endpoint yang sama: cukup salah satu
		}
	}

	public void unsubscribe(Long memberId, String endpoint) {
		subscriptionRepository.deleteByEndpointAndMemberId(endpoint, memberId);
	}

	// ===== Kirim =====

	/** Kirim di latar belakang setelah transaksi tersimpan (agar notifikasi yang batal tidak ikut terkirim). */
	public void sendAfterCommit(List<PushMessage> messages) {
		if (messages.isEmpty()) return;
		Runnable task = () -> executor.submit(() -> deliver(messages));
		if (TransactionSynchronizationManager.isSynchronizationActive()) {
			TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
				@Override
				public void afterCommit() {
					task.run();
				}
			});
		} else {
			task.run();
		}
	}

	/** Kirim langsung ke semua perangkat seorang member (tombol "kirim notifikasi uji"); hasil = jumlah terkirim. */
	public int sendNow(PushMessage message) {
		int sent = 0;
		for (PushSubscription s : subscriptionRepository.findByMemberId(message.memberId())) {
			if (sendOne(s, message)) sent++;
		}
		return sent;
	}

	private void deliver(List<PushMessage> messages) {
		try {
			Map<Long, List<PushMessage>> byMember = messages.stream().collect(Collectors.groupingBy(PushMessage::memberId));
			int sent = 0;
			for (PushSubscription s : subscriptionRepository.findByMemberIdIn(byMember.keySet())) {
				for (PushMessage m : byMember.getOrDefault(s.getMemberId(), List.of())) {
					if (sendOne(s, m)) sent++;
				}
			}
			if (sent > 0) log.info("Web push terkirim ke {} perangkat", sent);
		} catch (RuntimeException e) {
			log.warn("Gagal mengirim web push: {}", e.toString());
		}
	}

	private boolean sendOne(PushSubscription s, PushMessage m) {
		try {
			URI endpoint = URI.create(s.getEndpoint());
			byte[] body = WebPushCrypto.encrypt(json(m).getBytes(StandardCharsets.UTF_8),
					WebPushCrypto.unb64(s.getP256dh()), WebPushCrypto.unb64(s.getAuth()));
			String audience = endpoint.getScheme() + "://" + endpoint.getHost();
			Vapid keys = vapid();
			String jwt = WebPushCrypto.vapidJwt(audience, subject, Instant.now().plus(Duration.ofHours(12)).getEpochSecond(), keys.privateKey());
			HttpRequest request = HttpRequest.newBuilder(endpoint)
					.timeout(Duration.ofSeconds(15))
					.header("TTL", String.valueOf(Duration.ofDays(1).toSeconds()))
					.header("Urgency", "normal")
					.header("Content-Encoding", "aes128gcm")
					.header("Content-Type", "application/octet-stream")
					.header("Authorization", "vapid t=" + jwt + ", k=" + keys.publicKey())
					.POST(HttpRequest.BodyPublishers.ofByteArray(body))
					.build();
			HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
			int status = response.statusCode();
			if (status >= 200 && status < 300) {
				subscriptionRepository.markSuccess(s.getId());
				return true;
			}
			if (status == 404 || status == 410) {
				// Izin dicabut / aplikasi dihapus dari HP: langganan tidak berlaku lagi
				subscriptionRepository.deleteQuietly(s.getId());
			} else {
				log.warn("Web push ditolak ({}) oleh {}: {}", status, endpoint.getHost(), truncate(response.body()));
			}
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		} catch (Exception e) {
			log.warn("Web push gagal ke langganan {}: {}", s.getId(), e.toString());
		}
		return false;
	}

	// ===== Helper =====

	/**
	 * Kunci VAPID: dari env bila diisi; kalau tidak, dari tabel push_vapid_key (kunci privat terenkripsi
	 * dengan DATA_ENCRYPTION_KEY), dibuat otomatis saat pertama dibutuhkan.
	 */
	private synchronized Vapid vapid() {
		if (vapid != null) return vapid;
		try {
			PushVapidKey stored = keyRepository.findById((short) 1).orElse(null);
			if (stored == null) {
				KeyPair pair = WebPushCrypto.generateKeyPair();
				PushVapidKey k = new PushVapidKey();
				k.setId((short) 1);
				k.setPublicKey(WebPushCrypto.b64(WebPushCrypto.rawPublic((ECPublicKey) pair.getPublic())));
				k.setPrivateKey(secretCipher.encrypt(WebPushCrypto.b64(WebPushCrypto.rawPrivate((ECPrivateKey) pair.getPrivate())),
						SecretCipher.CTX_VAPID_PRIVATE_KEY));
				try {
					stored = keyRepository.saveAndFlush(k);
				} catch (DataIntegrityViolationException e) {
					stored = keyRepository.findById((short) 1).orElseThrow();
				}
				log.info("Kunci VAPID web push dibuat");
			}
			String privateKey = secretCipher.decrypt(stored.getPrivateKey(), SecretCipher.CTX_VAPID_PRIVATE_KEY);
			vapid = new Vapid(stored.getPublicKey(), WebPushCrypto.privateFromRaw(WebPushCrypto.unb64(privateKey)));
			return vapid;
		} catch (GeneralSecurityException e) {
			throw new IllegalStateException("Kunci VAPID tidak valid", e);
		}
	}

	static void validateEndpoint(String endpoint) {
		try {
			URI uri = URI.create(endpoint);
			String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
			if (!"https".equals(uri.getScheme()) || ALLOWED_HOST_SUFFIXES.stream().noneMatch(host::endsWith)) {
				throw new IllegalArgumentException();
			}
		} catch (IllegalArgumentException e) {
			throw new FieldValidationException("endpoint", "Layanan notifikasi browser ini tidak didukung");
		}
	}

	/** Subject VAPID: dari app.push.subject, atau origin https pertama aplikasi member (MEMBER_ALLOWED_ORIGINS). */
	private static String resolveSubject(String configured, String origins) {
		if (configured != null && !configured.isBlank()) return configured.trim();
		for (String o : origins.split(",")) {
			if (o.trim().startsWith("https://")) return o.trim();
		}
		return "mailto:pengurus@pbpandawa.id";
	}

	private static String json(PushMessage m) {
		return "{\"title\":" + quote(m.title()) + ",\"body\":" + quote(m.body()) + ",\"url\":" + quote(m.url() == null ? "/notifikasi" : m.url())
				+ ",\"tag\":" + quote(m.tag()) + "}";
	}

	private static String quote(String s) {
		if (s == null) return "null";
		StringBuilder out = new StringBuilder("\"");
		for (char c : s.toCharArray()) {
			switch (c) {
				case '"' -> out.append("\\\"");
				case '\\' -> out.append("\\\\");
				case '\n' -> out.append("\\n");
				case '\r' -> out.append("\\r");
				case '\t' -> out.append("\\t");
				default -> {
					if (c < 0x20) out.append(String.format("\\u%04x", (int) c));
					else out.append(c);
				}
			}
		}
		return out.append('"').toString();
	}

	private static String truncate(String s) {
		return s == null ? "" : s.substring(0, Math.min(200, s.length()));
	}

	/** Untuk uji: daftar sufiks host yang diizinkan. */
	static Set<String> allowedHostSuffixes() {
		return Set.copyOf(ALLOWED_HOST_SUFFIXES);
	}
}
