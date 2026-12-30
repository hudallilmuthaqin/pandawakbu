package id.pandawa.backend.model;

/** Status sesi absensi, dihitung dari opened_at / closed_at. */
public enum AttendanceSessionStatus {
	SCHEDULED,
	OPEN,
	CLOSED,
	/** Diakhiri permanen: tidak bisa dibuka lagi. */
	ENDED
}
