package id.pandawa.backend.model;

/** Cara member tercatat hadir. */
public enum AttendanceMethod {
	BUTTON,
	QR,
	MANUAL,
	/** Dipindahkan otomatis dari sesi hari sebelumnya yang berlanjut lewat tengah malam. */
	CONTINUED,
	/** Mendaftar drilling berkuota dari aplikasi (tanpa buka/tutup sesi & absen di lapangan). */
	REGISTERED
}
