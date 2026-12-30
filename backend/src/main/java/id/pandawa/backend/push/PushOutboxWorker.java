package id.pandawa.backend.push;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CancellationException;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import id.pandawa.backend.push.PushOutbox.Claimed;
import id.pandawa.backend.push.PushService.DeliveryResult;
import id.pandawa.backend.push.PushService.Outcome;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;

/**
 * Worker pengirim web push dari tabel push_outbox.
 * <ul>
 * <li>Setiap beberapa detik mengklaim batch baris jatuh tempo ({@code FOR UPDATE SKIP LOCKED} + lease), aman bila
 * backend berjalan lebih dari satu instance.</li>
 * <li>Batch dikirim paralel terbatas ({@code app.push.worker.concurrency}) dengan timeout pendek per request.</li>
 * <li>Error sementara (timeout, 408, 429, 5xx) dicoba lagi dengan backoff eksponensial sampai
 * {@code app.push.max-attempts}; 404/410 menghapus langganan; status akhir + alasan disimpan.</li>
 * <li>Hitungan terkirim/gagal: log ringkas per batch + metrik Micrometer {@code pandawa.push.delivery}
 * (tidak diekspos publik; endpoint actuator hanya health,info).</li>
 * </ul>
 */
@Component
@Slf4j
public class PushOutboxWorker {

	private final PushOutbox outbox;
	private final PushService pushService;
	private final boolean enabled;
	private final int batchSize;
	private final int maxAttempts;
	private final Duration retryBase;
	private final Duration retryMax;
	private final Duration lease;
	private final Duration maxRunPerTick;
	private final Duration retention;
	private final ExecutorService executor;
	private final Counter sent;
	private final Counter retried;
	private final Counter failed;
	private final Counter gone;

	public PushOutboxWorker(PushOutbox outbox, PushService pushService, MeterRegistry meters,
			@Value("${app.push.worker.enabled:true}") boolean enabled,
			@Value("${app.push.worker.batch-size:100}") int batchSize,
			@Value("${app.push.worker.concurrency:8}") int concurrency,
			@Value("${app.push.max-attempts:5}") int maxAttempts,
			@Value("${app.push.retry-base:PT30S}") Duration retryBase,
			@Value("${app.push.retry-max:PT1H}") Duration retryMax,
			@Value("${app.push.worker.lease:PT3M}") Duration lease,
			@Value("${app.push.worker.max-run-per-tick:PT20S}") Duration maxRunPerTick,
			@Value("${app.push.outbox-retention:P30D}") Duration retention) {
		this.outbox = outbox;
		this.pushService = pushService;
		this.enabled = enabled;
		this.batchSize = batchSize;
		this.maxAttempts = Math.max(1, maxAttempts);
		this.retryBase = retryBase;
		this.retryMax = retryMax;
		this.lease = lease;
		this.maxRunPerTick = maxRunPerTick;
		this.retention = retention;
		AtomicInteger n = new AtomicInteger();
		this.executor = Executors.newFixedThreadPool(Math.max(1, concurrency), r -> {
			Thread t = new Thread(r, "web-push-" + n.incrementAndGet());
			t.setDaemon(true);
			return t;
		});
		this.sent = delivery(meters, "sent");
		this.retried = delivery(meters, "retry");
		this.failed = delivery(meters, "failed");
		this.gone = delivery(meters, "gone");
		Gauge.builder("pandawa.push.outbox.backlog", this, w -> w.safeBacklog())
				.description("Jumlah push yang menunggu dikirim (PENDING + SENDING)").register(meters);
	}

	private static Counter delivery(MeterRegistry meters, String outcome) {
		return Counter.builder("pandawa.push.delivery").description("Hasil percobaan kirim web push").tag("outcome", outcome).register(meters);
	}

	@PreDestroy
	void shutdown() {
		// Baris yang sedang dikirim saat berhenti tetap SENDING; diambil ulang setelah lease habis
		executor.shutdownNow();
	}

	/** Tiap 2 detik: proses batch selama masih ada yang jatuh tempo, dibatasi waktu agar tidak memonopoli scheduler. */
	@Scheduled(initialDelayString = "${app.push.worker.initial-delay:PT15S}", fixedDelayString = "${app.push.worker.poll-interval:PT2S}")
	public void poll() {
		if (!enabled) return;
		long deadline = System.nanoTime() + maxRunPerTick.toNanos();
		try {
			while (processBatch() == batchSize && System.nanoTime() < deadline) {
				// lanjut batch berikutnya (mis. broadcast "absensi dibuka" ke banyak member)
			}
		} catch (RuntimeException e) {
			log.warn("Worker web push gagal memproses outbox: {}", e.toString());
		}
	}

	/** Pembersihan harian baris outbox yang sudah selesai dan lebih tua dari retensi (bawaan 30 hari). */
	@Scheduled(cron = "${app.push.outbox-cleanup-cron:0 40 3 * * *}", zone = "Asia/Jakarta")
	public void cleanup() {
		if (!enabled) return;
		try {
			int deleted = outbox.deleteFinishedOlderThan(retention, 1000);
			if (deleted > 0) log.info("Outbox web push: {} baris lama (> {} hari) dihapus", deleted, retention.toDays());
		} catch (RuntimeException e) {
			log.warn("Pembersihan outbox web push gagal: {}", e.toString());
		}
	}

	/** Klaim & kirim satu batch; hasil = jumlah baris yang diklaim. */
	public int processBatch() {
		List<Claimed> rows = outbox.claim(batchSize, lease);
		if (rows.isEmpty()) return 0;

		List<Future<DeliveryResult>> futures = new ArrayList<>(rows.size());
		for (Claimed row : rows) {
			futures.add(row.target() == null || expired(row) ? null : executor.submit(() -> pushService.deliver(row.target(), row.message())));
		}

		// Batas tunggu seluruh batch: lebih pendek dari lease agar hasil tercatat sebelum baris bisa diklaim ulang
		long deadline = System.nanoTime() + lease.toNanos() * 2 / 3;
		int[] tally = new int[Outcome.values().length];
		for (int i = 0; i < rows.size(); i++) {
			Claimed row = rows.get(i);
			Future<DeliveryResult> f = futures.get(i);
			DeliveryResult result;
			if (row.target() == null) {
				result = new DeliveryResult(Outcome.FAILED, null, "Langganan perangkat sudah dihapus", null);
			} else if (f == null) {
				result = new DeliveryResult(Outcome.FAILED, null, "Kedaluwarsa: tidak terkirim dalam " + PushOutbox.MESSAGE_TTL.toHours() + " jam", null);
			} else {
				result = await(f, deadline);
			}
			tally[record(row, result).ordinal()]++;
		}

		int s = tally[Outcome.SENT.ordinal()], r = tally[Outcome.RETRY.ordinal()], g = tally[Outcome.GONE.ordinal()],
				x = tally[Outcome.FAILED.ordinal()];
		sent.increment(s);
		retried.increment(r);
		gone.increment(g);
		failed.increment(x);
		if (r + g + x > 0) {
			log.info("Web push: {} terkirim, {} dijadwalkan ulang, {} langganan tidak berlaku, {} gagal permanen", s, r, g, x);
		} else {
			log.debug("Web push: {} terkirim", s);
		}
		return rows.size();
	}

	private DeliveryResult await(Future<DeliveryResult> f, long deadline) {
		try {
			return f.get(Math.max(0, deadline - System.nanoTime()), TimeUnit.NANOSECONDS);
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			f.cancel(true);
			return new DeliveryResult(Outcome.RETRY, null, "Dibatalkan (server berhenti)", null);
		} catch (java.util.concurrent.TimeoutException | CancellationException e) {
			f.cancel(true);
			return new DeliveryResult(Outcome.RETRY, null, "Batas waktu batch habis", null);
		} catch (ExecutionException e) {
			return new DeliveryResult(Outcome.RETRY, null, String.valueOf(e.getCause()), null);
		}
	}

	/** Simpan hasil; error sementara yang sudah mencapai batas percobaan menjadi FAILED. Hasil = outcome yang dicatat. */
	private Outcome record(Claimed row, DeliveryResult result) {
		switch (result.outcome()) {
			case SENT -> outbox.markSent(row, result.statusCode() == null ? 201 : result.statusCode());
			case GONE -> outbox.markFailed(row, result.statusCode(), result.error());
			case FAILED -> outbox.markFailed(row, result.statusCode(), result.error());
			case RETRY -> {
				Instant next = Instant.now().plus(backoff(row.attempts(), result.retryAfter()));
				if (row.attempts() >= maxAttempts || next.isAfter(row.createdAt().plus(PushOutbox.MESSAGE_TTL))) {
					outbox.markFailed(row, result.statusCode(), "Batas " + row.attempts() + " percobaan habis: " + result.error());
					return Outcome.FAILED;
				}
				outbox.markRetry(row, result.statusCode(), result.error(), next);
			}
		}
		return result.outcome();
	}

	/** Jeda sebelum percobaan berikutnya: retryBase × 4^(attempts−1) (30 dtk, 2 mnt, 8 mnt, 32 mnt), maks retryMax; Retry-After dihormati. */
	Duration backoff(int attempts, Duration retryAfter) {
		Duration d = retryBase;
		for (int i = 1; i < attempts && d.compareTo(retryMax) < 0; i++) d = d.multipliedBy(4);
		if (retryAfter != null && retryAfter.compareTo(d) > 0) d = retryAfter;
		return d.compareTo(retryMax) > 0 ? retryMax : d;
	}

	private static boolean expired(Claimed row) {
		return row.createdAt().plus(PushOutbox.MESSAGE_TTL).isBefore(Instant.now());
	}

	private double safeBacklog() {
		try {
			return outbox.backlog();
		} catch (RuntimeException e) {
			return Double.NaN;
		}
	}
}
