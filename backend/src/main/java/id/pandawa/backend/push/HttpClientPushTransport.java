package id.pandawa.backend.push;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** {@link PushTransport} memakai java.net.http.HttpClient (tanpa mengikuti redirect). */
@Component
public class HttpClientPushTransport implements PushTransport {

	private final HttpClient http;

	public HttpClientPushTransport(@Value("${app.push.connect-timeout:PT5S}") Duration connectTimeout) {
		this.http = HttpClient.newBuilder().connectTimeout(connectTimeout).followRedirects(HttpClient.Redirect.NEVER).build();
	}

	@Override
	public Response post(URI endpoint, Map<String, String> headers, byte[] body, Duration timeout) throws IOException, InterruptedException {
		HttpRequest.Builder request = HttpRequest.newBuilder(endpoint).timeout(timeout).POST(HttpRequest.BodyPublishers.ofByteArray(body));
		headers.forEach(request::header);
		HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
		return new Response(response.statusCode(), response.body(), response.headers().firstValue("Retry-After").orElse(null));
	}
}
