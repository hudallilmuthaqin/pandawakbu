package id.pandawa.backend.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

/** DIG-4: validasi daftar origin per area (tanpa pola *, tanpa path) dan bentuk baku origin. */
class AllowedOriginsTest {

	private static AllowedOrigins of(String member, String admin) {
		return new AllowedOrigins(member.split(","), admin.split(","), "");
	}

	@Test
	void parsesAndNormalizesOrigins() {
		AllowedOrigins origins = of(" https://PBpandawakbu.com/ , https://www.pbpandawakbu.com:443", "https://admin.pbpandawakbu.com");
		assertThat(origins.member()).containsExactly("https://pbpandawakbu.com", "https://www.pbpandawakbu.com");
		assertThat(origins.admin()).containsExactly("https://admin.pbpandawakbu.com");
		assertThat(origins.all()).containsExactly("https://pbpandawakbu.com", "https://www.pbpandawakbu.com",
				"https://admin.pbpandawakbu.com");
	}

	@Test
	void rejectsWildcardsPathsAndEmptyLists() {
		assertThatThrownBy(() -> of("https://*.pbpandawakbu.com", "https://admin.pbpandawakbu.com"))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("MEMBER_ALLOWED_ORIGINS");
		assertThatThrownBy(() -> of("https://pbpandawakbu.com", "*"))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("ADMIN_ALLOWED_ORIGINS");
		assertThatThrownBy(() -> of("http://*:5173", "http://localhost:5173")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> of("https://pbpandawakbu.com/app", "https://admin.pbpandawakbu.com"))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> of("pbpandawakbu.com", "https://admin.pbpandawakbu.com")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> of("https://pbpandawakbu.com", " ")).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("belum diisi");
	}

	@Test
	void normalizeHandlesOriginAndRefererValues() {
		assertThat(AllowedOrigins.normalize("https://Admin.PBpandawakbu.com")).isEqualTo("https://admin.pbpandawakbu.com");
		assertThat(AllowedOrigins.normalize("http://localhost:80")).isEqualTo("http://localhost");
		assertThat(AllowedOrigins.normalize("http://localhost:5173")).isEqualTo("http://localhost:5173");
		assertThat(AllowedOrigins.normalize("https://pbpandawakbu.com/profil?tab=1")).isEqualTo("https://pbpandawakbu.com");
		assertThat(AllowedOrigins.normalize("null")).isNull();
		assertThat(AllowedOrigins.normalize("")).isNull();
		assertThat(AllowedOrigins.normalize("file:///etc/passwd")).isNull();
		assertThat(AllowedOrigins.normalize("https://user:pw@pbpandawakbu.com")).isNull();
		assertThat(AllowedOrigins.normalize("ht tp://rusak")).isNull();
	}
}
