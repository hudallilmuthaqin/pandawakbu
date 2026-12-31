package id.pandawa.backend.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.MigrationState;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * PP-12: seluruh migrasi PRODUKSI (hanya db/migration + migrasi Java, TANPA profil dev / db/dev-data) berhasil
 * dijalankan dari database kosong pada PostgreSQL 17, lalu Hibernate memvalidasi skema (ddl-auto=validate) saat
 * context start. Ini simulasi "server baru / restore" dan menangkap migrasi yang rusak sebelum sampai ke production.
 * <p>
 * Database sekali pakai dibuat di server PostgreSQL yang sama dengan test lain (di CI: service postgres:17-alpine)
 * dan dihapus setelah test, jadi tidak butuh Docker-in-Docker / Testcontainers.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=", "app.push.worker.enabled=false" })
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class FreshDatabaseMigrationTest {

	private static final String DB_NAME = "pandawa_fresh_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);

	@Autowired
	private Flyway flyway;
	@Autowired
	private JdbcTemplate jdbc;

	@DynamicPropertySource
	static void freshDatabase(DynamicPropertyRegistry registry) throws SQLException {
		try (Connection c = adminConnection(); Statement st = c.createStatement()) {
			st.execute("CREATE DATABASE " + DB_NAME);
		}
		registry.add("spring.datasource.url", () -> serverUrl() + DB_NAME);
	}

	@AfterAll
	static void dropDatabase() throws SQLException {
		try (Connection c = adminConnection(); Statement st = c.createStatement()) {
			st.execute("DROP DATABASE IF EXISTS " + DB_NAME + " WITH (FORCE)");
		}
	}

	@Test
	void allProductionMigrationsApplyOnEmptyPostgres17() {
		assertThat(jdbc.queryForObject("SHOW server_version_num", Integer.class)).as("PostgreSQL 17 seperti production")
				.isGreaterThanOrEqualTo(170000);

		List<MigrationInfo> applied = List.of(flyway.info().applied());
		assertThat(applied).isNotEmpty();
		assertThat(applied).allSatisfy(m -> assertThat(m.getState()).isEqualTo(MigrationState.SUCCESS));
		// Tidak ada migrasi data contoh (db/dev-data memakai versi berdesimal, mis. 2.1) di profil produksi
		assertThat(applied).noneMatch(m -> m.getVersion() != null && m.getVersion().getVersion().contains("."));
		assertThat(flyway.info().pending()).isEmpty();

		String highest = MigrationNumbering.productionVersions().lastKey().toString();
		assertThat(flyway.info().current().getVersion().getVersion()).isEqualTo(highest);
	}

	@Test
	void migratingAgainIsANoOpAndValidates() {
		MigrateResult again = flyway.migrate();
		assertThat(again.migrationsExecuted).isZero();
		flyway.validate();
	}

	@Test
	void freshDatabaseHasNoSampleAccounts() {
		// Seed dev (V2_1) memberi password contoh ke member; di database produksi baru tidak boleh ada member sama sekali
		assertThat(jdbc.queryForObject("SELECT count(*) FROM member", Long.class)).isZero();
	}

	private static Connection adminConnection() throws SQLException {
		return DriverManager.getConnection(serverUrl() + "postgres", env("DB_USERNAME", "postgres"), env("DB_PASSWORD", "root"));
	}

	/** Alamat server dari env DB_URL (bila ada) atau bawaan application.properties, tanpa nama database. */
	private static String serverUrl() {
		String url = env("DB_URL", "jdbc:postgresql://localhost:5433/pandawa");
		int q = url.indexOf('?');
		String base = q < 0 ? url : url.substring(0, q);
		return base.substring(0, base.lastIndexOf('/') + 1);
	}

	private static String env(String name, String fallback) {
		String v = System.getenv(name);
		return v == null || v.isBlank() ? fallback : v;
	}
}
