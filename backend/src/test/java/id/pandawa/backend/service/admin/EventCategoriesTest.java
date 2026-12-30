package id.pandawa.backend.service.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.exception.FieldValidationException;

class EventCategoriesTest {

	@Test
	void blankBecomesNull() {
		assertThat(AdminEventService.normalizeCategories(null)).isNull();
		assertThat(AdminEventService.normalizeCategories("  ")).isNull();
	}

	@Test
	void sortsInFixedOrderAndDropsDuplicates() {
		assertThat(AdminEventService.normalizeCategories("Tunggal Putra, Ganda Putra,Ganda Putra"))
				.isEqualTo("Ganda Putra, Tunggal Putra");
	}

	@Test
	void rejectsUnknownCategory() {
		assertThatThrownBy(() -> AdminEventService.normalizeCategories("Ganda Putra, Campuran"))
				.isInstanceOf(FieldValidationException.class);
	}
}
