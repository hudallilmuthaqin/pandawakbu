package id.pandawa.backend.model;

import java.time.LocalDate;

/** Status informasi berdasarkan periodenya dibanding hari ini. */
public enum NewsStatus {
	COMING_SOON,
	ON_GOING,
	FINISHED;

	public static NewsStatus of(LocalDate startDate, LocalDate endDate, LocalDate today) {
		if (today.isBefore(startDate)) {
			return COMING_SOON;
		}
		// Tanpa tanggal selesai: berlaku terus
		return endDate != null && today.isAfter(endDate) ? FINISHED : ON_GOING;
	}
}
