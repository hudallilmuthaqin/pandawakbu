package id.pandawa.backend.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.core.io.support.SpringFactoriesLoader;
import org.springframework.mock.env.MockEnvironment;

import id.pandawa.backend.PandawaBackendApplication;

/** PP-11: profil dev ditolak di production, tetap boleh di laptop development. */
class DevProfileGuardTest {

	private final DevProfileGuard guard = new DevProfileGuard();

	private static MockEnvironment env(String member, String admin, String... profiles) {
		MockEnvironment env = new MockEnvironment();
		env.setActiveProfiles(profiles);
		env.setProperty("app.origins.member", member);
		env.setProperty("app.origins.admin", admin);
		return env;
	}

	@Test
	void devProfileWithProductionOriginsIsRejected() {
		MockEnvironment env = env("https://pbpandawakbu.com,https://www.pbpandawakbu.com", "https://admin.pbpandawakbu.com", "dev");
		assertThatThrownBy(() -> guard.postProcessEnvironment(env, new SpringApplication()))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("Profil 'dev' tidak boleh aktif di production");
	}

	@Test
	void devProfileIsRejectedWhenOnlyOneAreaUsesHttps() {
		MockEnvironment env = env("http://localhost:5173", "https://admin.contoh.id", "dev");
		assertThatThrownBy(() -> guard.postProcessEnvironment(env, new SpringApplication())).isInstanceOf(IllegalStateException.class);
	}

	@Test
	void devProfileOnLaptopIsAllowed() {
		assertThatCode(() -> guard.postProcessEnvironment(env("http://localhost:5173,http://192.168.1.10:5173", "http://localhost:5173", "dev"),
				new SpringApplication())).doesNotThrowAnyException();
		assertThatCode(() -> guard.postProcessEnvironment(env("https://localhost:5173", "https://app.localhost", "dev"),
				new SpringApplication())).doesNotThrowAnyException();
	}

	@Test
	void productionWithoutDevProfileIsAllowed() {
		assertThatCode(() -> guard.postProcessEnvironment(env("https://pbpandawakbu.com", "https://admin.pbpandawakbu.com"),
				new SpringApplication())).doesNotThrowAnyException();
	}

	@Test
	void explicitTestOverrideIsHonoured() {
		MockEnvironment env = env("https://pbpandawakbu.com", "https://admin.pbpandawakbu.com", "dev");
		env.setProperty(DevProfileGuard.TEST_OVERRIDE, "true");
		assertThatCode(() -> guard.postProcessEnvironment(env, new SpringApplication())).doesNotThrowAnyException();
	}

	@Test
	void guardIsRegisteredWithSpringBoot() {
		assertThat(SpringFactoriesLoader.loadFactoryNames(EnvironmentPostProcessor.class, getClass().getClassLoader()))
				.contains(DevProfileGuard.class.getName());
	}

	@Test
	void realStartupFailsBeforeTouchingTheDatabase() {
		// Database sengaja tidak ada: bila guard tidak jalan lebih dulu, error-nya adalah koneksi DB / Flyway
		// Argumen command line (prioritas tertinggi), seperti env MEMBER_ALLOWED_ORIGINS di server
		SpringApplicationBuilder app = new SpringApplicationBuilder(PandawaBackendApplication.class).web(WebApplicationType.NONE)
				.profiles("dev");
		String[] args = { "--app.origins.member=https://pbpandawakbu.com", "--app.origins.admin=https://admin.pbpandawakbu.com",
				"--spring.datasource.url=jdbc:postgresql://127.0.0.1:1/tidak_ada",
				"--app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
				"--app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" };
		assertThatThrownBy(() -> app.run(args)).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("Profil 'dev' tidak boleh aktif di production");
	}
}
