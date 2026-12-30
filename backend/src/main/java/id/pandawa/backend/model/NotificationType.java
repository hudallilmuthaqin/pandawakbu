package id.pandawa.backend.model;

import java.util.List;

/** Jenis notifikasi member; placeholders = variabel yang bisa dipakai di template-nya. */
public enum NotificationType {
	/** Pendaftaran member disetujui admin; dikirim ke member tersebut. */
	MEMBER_APPROVED(List.of("nama", "kategori", "no_member")),
	/** Event baru dibuat admin; dikirim ke semua member aktif. */
	EVENT_NEW(List.of("nama", "event", "tanggal", "lokasi", "kategori_event")),
	/** Hari pertama event (otomatis pukul 06.00 WIB); dikirim ke peserta yang terdaftar. */
	EVENT_START(List.of("nama", "event", "tanggal", "lokasi")),
	/** Informasi baru dipublikasikan; dikirim ke semua member (aktif & menunggu persetujuan). */
	NEWS_NEW(List.of("nama", "judul", "ringkasan")),
	/** Sesi absensi dibuka (otomatis sesuai jam / manual admin); dikirim ke semua member aktif. */
	ATTENDANCE_OPEN(List.of("nama", "sesi", "tanggal", "jam")),
	/** Match latihan member menjadi antrean terdepan di lapangannya. */
	MATCH_NEXT(List.of("nama", "lapangan", "match", "sesi")),
	/** Admin memulai match latihan member. */
	MATCH_START(List.of("nama", "lapangan", "match", "sesi")),
	/** Bid: member ada di pihak yang menang. */
	BID_WON(List.of("nama", "bid", "pasangan", "lawan", "match")),
	/** Bid: member ada di pihak yang kalah dan harus mentraktir. */
	BID_LOST(List.of("nama", "bid", "pasangan_kalah", "penerima", "match")),
	/** Bid: pihak yang kalah menandai sudah mentraktir; dikirim ke pemenang untuk dikonfirmasi. */
	BID_CLAIMED(List.of("nama", "bid", "nama_lawan", "match")),
	/** Bid: pemenang mengonfirmasi traktiran lunas; dikirim ke yang mentraktir. */
	BID_PAID(List.of("nama", "bid", "penerima", "match")),
	/** Bid dibatalkan (walk out / hasil dihapus). */
	BID_CANCELLED(List.of("nama", "bid", "match", "alasan"));

	private final List<String> placeholders;

	NotificationType(List<String> placeholders) {
		this.placeholders = placeholders;
	}

	public List<String> placeholders() {
		return placeholders;
	}
}
