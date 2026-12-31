package id.pandawa.backend.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;

/**
 * PP-12: penomoran migrasi Flyway aman sebelum sampai ke server. Nomor ganda (mis. dua file V46, near-miss yang
 * pernah terjadi) membuat Flyway menolak start -> backend crash-loop. Pemeriksaan "nomor baru harus lebih besar
 * dari tertinggi di main" ada di scripts/check-migrations.sh (butuh riwayat git) dan dijalankan CI.
 */
class MigrationNumberingTest {

	private static final List<Path> ALL = List.of(MigrationNumbering.SQL_PRODUCTION, MigrationNumbering.JAVA_PRODUCTION,
			MigrationNumbering.SQL_DEV);

	@Test
	void noDuplicateVersionsAcrossProductionJavaAndDevMigrations() {
		Map<MigrationVersion, List<Path>> byVersion = MigrationNumbering.byVersion(ALL);
		assertThat(byVersion).isNotEmpty();
		assertThat(byVersion.entrySet()).allSatisfy(e -> assertThat(e.getValue()).as("versi %s dipakai lebih dari satu file", e.getKey())
				.hasSize(1));
	}

	@Test
	void everyFileInMigrationFoldersFollowsFlywayNaming() {
		// Flyway diam-diam MELEWATI file yang namanya salah (mis. v50_x.sql / V50_x.sql), jadi migrasi tidak pernah jalan
		for (Path dir : List.of(MigrationNumbering.SQL_PRODUCTION, MigrationNumbering.SQL_DEV)) {
			assertThat(MigrationNumbering.scan(dir)).allSatisfy(m -> assertThat(m.version())
					.as("nama file migrasi tidak sesuai pola V<angka>__<deskripsi>.sql: %s", m.file()).isNotNull());
		}
		assertThat(MigrationNumbering.scan(MigrationNumbering.JAVA_PRODUCTION))
				.allSatisfy(m -> assertThat(m.version()).as("file di package migration: %s", m.file()).isNotNull());
	}

	@Test
	void productionMigrationsAreIntegersAndDevSeedsAreDecimals() {
		// Versi berdesimal (V2_1) disediakan untuk data contoh dev; migrasi produksi selalu bilangan bulat
		assertThat(MigrationNumbering.productionVersions().keySet()).allSatisfy(v -> assertThat(v.getVersion()).doesNotContain("."));
		assertThat(MigrationNumbering.byVersion(List.of(MigrationNumbering.SQL_DEV)).keySet())
				.allSatisfy(v -> assertThat(v.getVersion()).contains("."));
	}

	@Test
	void versionParsingFollowsFlywayRules() {
		assertThat(MigrationNumbering.version("V01__a.sql")).isEqualTo(MigrationNumbering.version("V1__b.sql"));
		assertThat(MigrationNumbering.version("V2_1__a.sql")).isNotEqualTo(MigrationNumbering.version("V2_10__a.sql"));
		assertThat(MigrationNumbering.version("V50_tanpa_garis_ganda.sql")).isNull();
		assertThat(MigrationNumbering.version("v50__huruf_kecil.sql")).isNull();
	}
}
