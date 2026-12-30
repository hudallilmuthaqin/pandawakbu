package id.pandawa.backend.push;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyPair;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.time.Duration;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.model.PushSubscription;
import id.pandawa.backend.model.PushVapidKey;
import id.pandawa.backend.repository.PushSubscriptionRepository;
import id.pandawa.backend.repository.PushVapidKeyRepository;
import id.pandawa.backend.security.SecretCipher;
import lombok.extern.slf4j.Slf4j;

/**
 * Notifikasi di layar HP lewat Web Push. Setiap notifikasi lonceng juga dikirim ke semua perangkat member
 * yang sudah mengizinkan notifikasi; perangkat yang sudah tidak berlaku (404/410) otomatis dihapus.
 *
 * Pengiriman tidak langsung: {@link #enqueue} mencatat push ke tabel push_outbox dalam transaksi notifikasinya,
 * lalu {@link PushOutboxWorker} mengirimnya (paralel terbatas, retry dengan backoff) lewat {@link #deliver}.
 */
@Service
@Slf4j
public class PushService {

	/** Hanya layanan push resmi browser; mencegah server dipakai mengirim request ke alamat sembarang. */
	private static final List<String> ALLOWED_HOST_SUFFIXES = List.of(
			".googleapis.com", ".mozilla.com", ".mozaws.net", ".push.apple.com", ".notify.windows.com");

	public record PushMessage(Long memberId, String title, String body, String url, String tag) {
	}

	/** Perangkat tujuan satu push. */
	public record Target(Long subscriptionId, String endpoint, String p256dh, String auth) {
		static Target of(PushSubscription s) {
			return new Target(s.getId(), s.getEndpoint(), s.getP256dh(), s.getAuth());
		}
	}

	/** Hasil satu percobaan kirim. */
	public enum Outcome {
		/** Diterima layanan push (2xx). */
		SENT,
		/** Langganan tidak berlaku lagi (404/410); langganan sudah dihapus. */
		GONE,
		/** Error sementara (timeout, koneksi, 408, 429, 5xx): boleh dicoba lagi. */
		RETRY,
		/** Ditolak permanen (4xx lain, data langganan rusak): tidak dicoba lagi. */
		FAILED
	}

	/** retryAfter = permintaan jeda dari layanan push (header Retry-After), boleh null. */
	public record DeliveryResult(Outcome outcome, Integer statusCode, String error, Duration retryAfter) {
	}

	private record Vapid(String publicKey, ECPrivateKey privateKey) {
	}

	private final PushSubscriptionRepository subscriptionRepository;
	private final PushVapidKeyRepository keyRepository;
	private final PushOutbox outbox;
	private final PushTransport transport;
	private final SecretCipher secretCipher;
	/** Batas waktu satu request ke layanan push (sebelumnya 15 detik). */
	private final Duration requestTimeout;
	private final String subject;
	/** Kunci VAPID dari env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY); kosong = pakai kunci di database (terenkripsi). */
	private final String configuredPublicKey;
	private final String configuredPrivateKey;
	private volatile Vapid vapid;

	public PushService(PushSubscriptionRepository subscriptionRepository, PushVapidKeyRepository keyRepository,
			PushOutbox outbox, PushTransport transport, SecretCipher secretCipher,
			@Value("${app.push.subject:}") String subject, @Value("${app.origins.member:}") String origins,
			@Value("${app.push.vapid-public-key:}") String vapidPublicKey,
			@Value("${app.push.vapid-private-key:}") String vapidPrivateKey,
			@Value("${app.push.request-timeout:PT5S}") Duration requestTimeout) {
		this.subscriptionRepository = subscriptionRepository;
		this.keyRepository = keyRepository;
		this.outbox = outbox;
		this.transport = transport;
		this.secretCipher = secretCipher;
		this.requestTimeout = requestTimeout;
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

	/**
	 * Catat push ke outbox (tabel push_outbox), satu baris per perangkat member. Dipanggil di dalam transaksi
	 * notifikasi: bila transaksi batal, push ikut batal; bila tersimpan, push tidak hilang walau server restart.
	 * Pengiriman dilakukan {@link PushOutboxWorker}.
	 */
	public int enqueue(List<PushMessage> messages) {
		return outbox.enqueue(messages);
	}

	/** Kirim langsung ke semua perangkat seorang member (tombol "kirim notifikasi uji"); hasil = jumlah terkirim. */
	public int sendNow(PushMessage message) {
		int sent = 0;
		for (PushSubscription s : subscriptionRepository.findByMemberId(message.memberId())) {
			if (deliver(Target.of(s), message).outcome() == Outcome.SENT) sent++;
		}
		return sent;
	}

	/**
	 * Satu percobaan kirim ke satu perangkat. Langganan yang berhasil dicatat waktu suksesnya; langganan yang
	 * tidak berlaku lagi (404/410) dihapus. Tidak melempar exception: semua kegagalan dikembalikan sebagai hasil.
	 */
	public DeliveryResult deliver(Target target, PushMessage m) {
		URI endpoint;
		byte[] body;
		Map<String, String> headers = new LinkedHashMap<>();
		try {
			validateEndpoint(target.endpoint());
			endpoint = URI.create(target.endpoint());
			body = WebPushCrypto.encrypt(json(m).getBytes(StandardCharsets.UTF_8),
					WebPushCrypto.unb64(target.p256dh()), WebPushCrypto.unb64(target.auth()));
			String audience = endpoint.getScheme() + "://" + endpoint.getHost();
			Vapid keys = vapid();
			String jwt = WebPushCrypto.vapidJwt(audience, subject, Instant.now().plus(Duration.ofHours(12)).getEpochSecond(), keys.privateKey());
			headers.put("TTL", String.valueOf(PushOutbox.MESSAGE_TTL.toSeconds()));
			headers.put("Urgency", "normal");
			headers.put("Content-Encoding", "aes128gcm");
			headers.put("Content-Type", "application/octet-stream");
			headers.put("Authorization", "vapid t=" + jwt + ", k=" + keys.publicKey());
		} catch (GeneralSecurityException | RuntimeException e) {
			// Data langganan rusak / endpoint tidak diizinkan: mencoba ulang tidak akan membantu
			log.warn("Web push ke langganan {} tidak bisa disiapkan: {}", target.subscriptionId(), e.toString());
			return new DeliveryResult(Outcome.FAILED, null, truncate(e.toString()), null);
		}

		PushTransport.Response response;
		try {
			response = transport.post(endpoint, headers, body, requestTimeout);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			return new DeliveryResult(Outcome.RETRY, null, "Dibatalkan (server berhenti)", null);
		} catch (HttpTimeoutException e) {
			return new DeliveryResult(Outcome.RETRY, null, "Timeout " + requestTimeout.toSeconds() + " detik ke " + endpoint.getHost(), null);
		} catch (IOException | RuntimeException e) {
			return new DeliveryResult(Outcome.RETRY, null, truncate(e.toString()), null);
		}

		int status = response.status();
		if (status >= 200 && status < 300) {
			if (target.subscriptionId() != null) subscriptionRepository.markSuccess(target.subscriptionId());
			return new DeliveryResult(Outcome.SENT, status, null, null);
		}
		if (status == 404 || status == 410) {
			// Izin dicabut / aplikasi dihapus dari HP: langganan tidak berlaku lagi
			if (target.subscriptionId() != null) subscriptionRepository.deleteQuietly(target.subscriptionId());
			return new DeliveryResult(Outcome.GONE, status, "Langganan tidak berlaku lagi (" + status + ")", null);
		}
		String error = truncate("HTTP " + status + " dari " + endpoint.getHost() + ": " + (response.body() == null ? "" : response.body()));
		if (status == 408 || status == 429 || status >= 500) {
			return new DeliveryResult(Outcome.RETRY, status, error, parseRetryAfter(response.retryAfter()));
		}
		log.warn("Web push ditolak permanen: {}", error);
		return new DeliveryResult(Outcome.FAILED, status, error, null);
	}

	/** Header Retry-After: detik atau tanggal HTTP; null bila kosong / tidak valid. */
	static Duration parseRetryAfter(String value) {
		if (value == null || value.isBlank()) return null;
		String v = value.trim();
		try {
			long seconds = Long.parseLong(v);
			return seconds >= 0 ? Duration.ofSeconds(seconds) : null;
		} catch (NumberFormatException e) {
			try {
				Duration d = Duration.between(Instant.now(), ZonedDateTime.parse(v, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant());
				return d.isNegative() ? Duration.ZERO : d;
			} catch (DateTimeParseException ex) {
				return null;
			}
		}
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
		return s == null ? "" : s.substring(0, Math.min(250, s.length()));
	}

	/** Untuk uji: daftar sufiks host yang diizinkan. */
	static Set<String> allowedHostSuffixes() {
		return Set.copyOf(ALLOWED_HOST_SUFFIXES);
	}
}
