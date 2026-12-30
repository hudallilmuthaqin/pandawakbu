package id.pandawa.backend.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.Test;

class NewsStatusTest {

	private static final LocalDate TODAY = LocalDate.of(2026, 11, 17);

	@Test
	void withoutEndDateStaysOnGoingForever() {
		assertThat(NewsStatus.of(TODAY.minusDays(30), null, TODAY)).isEqualTo(NewsStatus.ON_GOING);
		assertThat(NewsStatus.of(TODAY, null, TODAY)).isEqualTo(NewsStatus.ON_GOING);
		assertThat(NewsStatus.of(TODAY.plusDays(1), null, TODAY)).isEqualTo(NewsStatus.COMING_SOON);
	}

	@Test
	void withEndDateKeepsExistingRules() {
		assertThat(NewsStatus.of(TODAY.minusDays(3), TODAY.minusDays(1), TODAY)).isEqualTo(NewsStatus.FINISHED);
		assertThat(NewsStatus.of(TODAY.minusDays(3), TODAY, TODAY)).isEqualTo(NewsStatus.ON_GOING);
	}
}
