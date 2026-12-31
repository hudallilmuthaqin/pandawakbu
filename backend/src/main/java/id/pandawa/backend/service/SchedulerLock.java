package id.pandawa.backend.service;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import javax.sql.DataSource;

import org.springframework.stereotype.Component;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Kunci terdistribusi ringan untuk job terjadwal (PP-18) memakai PostgreSQL advisory lock: bila backend berjalan
 * lebih dari satu instance, hanya satu instance yang menjalankan job yang sama pada satu waktu; instance lain
 * melewatkan putaran itu. Tanpa tabel / dependency tambahan.
 * <p>
 * Kunci dipegang oleh satu koneksi khusus selama job berjalan (job sendiri memakai koneksi lain dari pool) dan
 * dilepas di akhir. Bila backend mati / koneksi putus, PostgreSQL otomatis melepas kuncinya, jadi tidak ada kunci
 * "nyangkut" seperti pada kunci berbasis baris tabel.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SchedulerLock {

	/** Ruang nama kunci aplikasi ini ("PDAW") agar tidak bertabrakan dengan advisory lock lain di database yang sama. */
	static final int NAMESPACE = 0x50444157;

	/** Satu nomor tetap per job (jangan diubah selama ada instance lama yang masih berjalan). */
	public enum Job {
		ATTENDANCE_SCHEDULE(1), EVENT_START_NOTIFIER(2);

		final int id;

		Job(int id) {
			this.id = id;
		}
	}

	private final DataSource dataSource;

	/** Jalankan {@code task} bila kunci job ini didapat; false bila sedang dijalankan instance lain (atau DB tidak bisa dihubungi). */
	public boolean runExclusive(Job job, Runnable task) {
		try (Connection connection = dataSource.getConnection()) {
			if (!tryLock(connection, job)) {
				log.debug("Job {} sedang berjalan di instance lain; putaran ini dilewati", job);
				return false;
			}
			try {
				task.run();
				return true;
			} finally {
				unlock(connection, job);
			}
		} catch (SQLException e) {
			log.warn("Job {} dilewati: kunci job tidak bisa diambil ({})", job, e.getMessage());
			return false;
		}
	}

	private static boolean tryLock(Connection connection, Job job) throws SQLException {
		try (PreparedStatement ps = connection.prepareStatement("SELECT pg_try_advisory_lock(?, ?)")) {
			ps.setInt(1, NAMESPACE);
			ps.setInt(2, job.id);
			try (ResultSet rs = ps.executeQuery()) {
				return rs.next() && rs.getBoolean(1);
			}
		}
	}

	private static void unlock(Connection connection, Job job) {
		try (PreparedStatement ps = connection.prepareStatement("SELECT pg_advisory_unlock(?, ?)")) {
			ps.setInt(1, NAMESPACE);
			ps.setInt(2, job.id);
			ps.execute();
		} catch (SQLException e) {
			// Koneksi kembali ke pool: pastikan tidak ada kunci tertinggal di sesi ini
			log.warn("Gagal melepas kunci job {}: {}", job, e.getMessage());
			try (Statement st = connection.createStatement()) {
				st.execute("SELECT pg_advisory_unlock_all()");
			} catch (SQLException ignored) {
				// koneksi rusak: Hikari membuangnya, PostgreSQL melepas kunci saat sesi berakhir
			}
		}
	}
}
