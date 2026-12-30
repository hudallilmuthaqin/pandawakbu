package id.pandawa.backend.migration;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.stereotype.Component;

import id.pandawa.backend.security.SecretCipher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * DIG-3: enkripsi kunci TOTP admin & kunci privat VAPID yang masih plaintext.
 * <p>
 * Migrasi Java (bean Spring, didaftarkan otomatis ke Flyway oleh Spring Boot) karena butuh kunci dari
 * env DATA_ENCRYPTION_KEY. Idempoten: nilai yang sudah berformat "enc:v1:" dilewati.
 * Berjalan dalam transaksi Flyway; bila gagal, seluruh perubahan dibatalkan.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class V47__encrypt_existing_secrets extends BaseJavaMigration {

	private final SecretCipher cipher;

	@Override
	public void migrate(Context context) throws SQLException {
		Connection c = context.getConnection();
		int totp = encryptColumn(c, "admin_user", "id", "totp_secret", SecretCipher.CTX_TOTP_SECRET);
		int pending = encryptColumn(c, "admin_user", "id", "totp_pending_secret", SecretCipher.CTX_TOTP_PENDING_SECRET);
		int vapid = encryptColumn(c, "push_vapid_key", "id", "private_key", SecretCipher.CTX_VAPID_PRIVATE_KEY);
		log.info("Enkripsi data rahasia: {} kunci TOTP, {} kunci TOTP tertunda, {} kunci VAPID", totp, pending, vapid);
	}

	/** Nama tabel/kolom berasal dari konstanta di atas (bukan input pengguna). */
	int encryptColumn(Connection c, String table, String idColumn, String column, String ctx) throws SQLException {
		Map<Long, String> plain = new LinkedHashMap<>();
		try (PreparedStatement select = c.prepareStatement(
				"SELECT " + idColumn + ", " + column + " FROM " + table + " WHERE " + column + " IS NOT NULL FOR UPDATE");
				ResultSet rs = select.executeQuery()) {
			while (rs.next()) {
				String value = rs.getString(2);
				if (!SecretCipher.isEncrypted(value)) plain.put(rs.getLong(1), value);
			}
		}
		try (PreparedStatement update = c.prepareStatement(
				"UPDATE " + table + " SET " + column + " = ? WHERE " + idColumn + " = ?")) {
			for (Map.Entry<Long, String> e : plain.entrySet()) {
				update.setString(1, cipher.encrypt(e.getValue(), ctx));
				update.setLong(2, e.getKey());
				update.addBatch();
			}
			if (!plain.isEmpty()) update.executeBatch();
		}
		return plain.size();
	}
}
