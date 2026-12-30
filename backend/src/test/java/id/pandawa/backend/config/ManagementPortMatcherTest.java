package id.pandawa.backend.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

/** PP-16: metrik Actuator hanya terbuka lewat port manajemen internal, tidak pernah lewat port aplikasi. */
class ManagementPortMatcherTest {

	@Test
	void matchesOnlyRequestsOnSeparateManagementPort() {
		assertThat(SecurityConfig.managementPortOnly(8080, 8081).matches(on(8081))).isTrue();
		assertThat(SecurityConfig.managementPortOnly(8080, 8081).matches(on(8080))).isFalse();
	}

	@Test
	void neverMatchesWhenManagementPortIsNotSeparate() {
		assertThat(SecurityConfig.managementPortOnly(8080, 8080).matches(on(8080))).isFalse();
		assertThat(SecurityConfig.managementPortOnly(8080, -1).matches(on(8080))).isFalse();
	}

	private static MockHttpServletRequest on(int port) {
		MockHttpServletRequest request = new MockHttpServletRequest("GET", "/actuator/metrics");
		request.setLocalPort(port);
		return request;
	}
}
