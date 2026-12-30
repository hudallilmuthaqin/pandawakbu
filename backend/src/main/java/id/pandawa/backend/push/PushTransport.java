package id.pandawa.backend.push;

import java.io.IOException;
import java.net.URI;
import java.time.Duration;
import java.util.Map;

/**
 * Kirim satu request HTTP ke layanan push browser. Dipisah dari {@link PushService} agar logika retry
 * bisa diuji tanpa jaringan.
 */
public interface PushTransport {

	/** retryAfter = isi header Retry-After (boleh null). */
	record Response(int status, String body, String retryAfter) {
	}

	Response post(URI endpoint, Map<String, String> headers, byte[] body, Duration timeout) throws IOException, InterruptedException;
}
