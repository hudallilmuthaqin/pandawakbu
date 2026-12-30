package id.pandawa.backend.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.util.UUID;

import javax.sql.DataSource;

import org.flywaydb.core.api.configuration.Configuration;
import org.flywaydb.core.api.migration.Context;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import id.pandawa.backend.security.SecretCipher;

/**
 * DIG-3: migrasi V47 mengenkripsi kunci TOTP / VAPID lama yang masih plaintext, dan aman dijalankan ulang.
 * Data lama disimulasikan dengan menulis plaintext langsung ke tabel, lalu migrasi dijalankan pada koneksi tersebut.
 */
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" })
@ActiveProfiles("dev")
class EncryptExistingSecretsMigrationTest {

	private static final String LEGACY_TOTP = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
	private static final String LEGACY_PENDING = "KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU";
	private static final String LEGACY_VAPID_PRIVATE = "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94";

	@Autowired
	private DataSource dataSource;
	@Autowired
	private JdbcTemplate jdbc;
	@Autowired
	private SecretCipher cipher;
	@Autowired
	private V47__encrypt_existing_secrets migration;

	@Test
	void encryptsLegacyPlaintextSecretsIdempotently() throws Exception {
		String username = "legacy-" + UUID.randomUUID().toString().substring(0, 8);
		Long id = jdbc.queryForObject("""
				INSERT INTO admin_user (username, full_name, password_hash, totp_secret, totp_pending_secret)
				VALUES (?, 'Admin Lama', 'x', ?, ?) RETURNING id""", Long.class, username, LEGACY_TOTP, LEGACY_PENDING);
		String vapidBefore = jdbc.query("SELECT private_key FROM push_vapid_key WHERE id = 1",
				rs -> rs.next() ? rs.getString(1) : null);
		jdbc.update("""
				INSERT INTO push_vapid_key (id, public_key, private_key) VALUES (1, 'pub', ?)
				ON CONFLICT (id) DO UPDATE SET private_key = EXCLUDED.private_key""", LEGACY_VAPID_PRIVATE);
		try {
			runMigration();

			String totp = column("totp_secret", id);
			String pending = column("totp_pending_secret", id);
			String vapid = jdbc.queryForObject("SELECT private_key FROM push_vapid_key WHERE id = 1", String.class);
			assertThat(totp).startsWith(SecretCipher.PREFIX);
			assertThat(pending).startsWith(SecretCipher.PREFIX);
			assertThat(vapid).startsWith(SecretCipher.PREFIX);
			assertThat(cipher.decrypt(totp, SecretCipher.CTX_TOTP_SECRET)).isEqualTo(LEGACY_TOTP);
			assertThat(cipher.decrypt(pending, SecretCipher.CTX_TOTP_PENDING_SECRET)).isEqualTo(LEGACY_PENDING);
			assertThat(cipher.decrypt(vapid, SecretCipher.CTX_VAPID_PRIVATE_KEY)).isEqualTo(LEGACY_VAPID_PRIVATE);

			// Dijalankan ulang: nilai yang sudah terenkripsi tidak berubah (tidak terenkripsi dua kali)
			runMigration();
			assertThat(column("totp_secret", id)).isEqualTo(totp);
			assertThat(jdbc.queryForObject("SELECT private_key FROM push_vapid_key WHERE id = 1", String.class)).isEqualTo(vapid);
		} finally {
			jdbc.update("DELETE FROM admin_user WHERE id = ?", id);
			if (vapidBefore == null) {
				jdbc.update("DELETE FROM push_vapid_key WHERE id = 1");
			} else {
				jdbc.update("UPDATE push_vapid_key SET private_key = ? WHERE id = 1", vapidBefore);
			}
		}
	}

	private String column(String name, Long id) {
		return jdbc.queryForObject("SELECT " + name + " FROM admin_user WHERE id = ?", String.class, id);
	}

	private void runMigration() throws Exception {
		try (Connection connection = dataSource.getConnection()) {
			migration.migrate(new Context() {
				@Override
				public Configuration getConfiguration() {
					return null;
				}

				@Override
				public Connection getConnection() {
					return connection;
				}
			});
		}
	}
}
