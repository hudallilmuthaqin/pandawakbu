package id.pandawa.backend.service.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.exception.FieldValidationException;

class SponsorWhatsappNumberTest {

	@Test
	void normalizesCommonIndonesianFormats() {
		assertThat(AdminContentService.normalizeWhatsapp("0812-3456-7890")).isEqualTo("6281234567890");
		assertThat(AdminContentService.normalizeWhatsapp("+62 812 3456 7890")).isEqualTo("6281234567890");
		assertThat(AdminContentService.normalizeWhatsapp("6281234567890")).isEqualTo("6281234567890");
		assertThat(AdminContentService.normalizeWhatsapp("81234567890")).isEqualTo("6281234567890");
	}

	@Test
	void blankMeansNoWhatsapp() {
		assertThat(AdminContentService.normalizeWhatsapp(null)).isNull();
		assertThat(AdminContentService.normalizeWhatsapp("  ")).isNull();
	}

	@Test
	void rejectsInvalidNumbers() {
		assertThatThrownBy(() -> AdminContentService.normalizeWhatsapp("12345")).isInstanceOf(FieldValidationException.class);
		assertThatThrownBy(() -> AdminContentService.normalizeWhatsapp("0812")).isInstanceOf(FieldValidationException.class);
		assertThatThrownBy(() -> AdminContentService.normalizeWhatsapp("1234567890123")).isInstanceOf(FieldValidationException.class);
	}
}
