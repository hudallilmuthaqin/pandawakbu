package id.pandawa.backend.dto.admin;

import id.pandawa.backend.model.MemberCategory;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import id.pandawa.backend.model.Event;
import id.pandawa.backend.model.EventPair;
import id.pandawa.backend.model.EventRegistration;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.News;
import id.pandawa.backend.model.NewsStatus;
import id.pandawa.backend.model.OrgPosition;
import id.pandawa.backend.model.Sponsor;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTO panel admin untuk Event, Informasi, Struktur Organisasi, Sponsor, dan Dashboard. */
public final class AdminContentDtos {

	private AdminContentDtos() {
	}

	// ===== Dashboard =====

	public record Dashboard(long membersTotal, long membersPending, long membersActive, long membersInactive,
			long upcomingEvents, long eventRegistrations, long news, long sponsors,
			List<AdminMemberDtos.MemberRow> latestPending) {
	}

	// ===== Event =====

	/** Data form event; gambar dikirim terpisah sebagai bagian multipart "image". */
	public record EventRequest(
			@NotBlank(message = "Judul wajib diisi") @Size(max = 150, message = "Judul maksimal 150 karakter") String title,
			@NotBlank(message = "Jenis event wajib diisi") @Size(max = 50, message = "Jenis event maksimal 50 karakter") String category,
			@NotNull(message = "Tanggal mulai wajib diisi") LocalDate startDate,
			/** null = berjalan sampai ditutup admin. */ LocalDate endDate,
			@NotBlank(message = "Lokasi wajib diisi") @Size(max = 150, message = "Lokasi maksimal 150 karakter") String location,
			String description,
			@Size(max = 150, message = "Kategori pertandingan maksimal 150 karakter") String competitionTypes,
			boolean registrationOpen,
			@NotNull(message = "Jumlah lapangan wajib diisi")
			@Min(value = 1, message = "Minimal 1 lapangan") @Max(value = 20, message = "Maksimal 20 lapangan") Integer courtCount,
			/** 3 = maksimal 3 set, 1 = satu set; kosong = 3. */
			Integer scoreSets,
			boolean removeImage) {
	}

	public record EventDetail(Long id, String title, String category, LocalDate startDate, LocalDate endDate,
			String location, String description, String competitionTypes, String imageUrl, boolean registrationOpen,
			int courtCount, int scoreSets, long registrantCount) {

		public static EventDetail from(Event e, long registrantCount) {
			return new EventDetail(e.getId(), e.getTitle(), e.getCategory(), e.getStartDate(), e.getEndDate(),
					e.getLocation(), e.getDescription(), e.getCompetitionTypes(), e.getImageUrl(), e.isRegistrationOpen(),
					e.getCourtCount(), e.getScoreSets(), registrantCount);
		}
	}

	/** Pendaftar event, termasuk kontak (hanya untuk admin). */
	/** guest = peserta non-member (memberId, memberNumber, photoUrl null). */
	public record RegistrationRow(Long id, Long memberId, String memberNumber, String fullName, String phone,
			String email, String club, String competitionCategory, String photoUrl, Instant registeredAt, boolean guest) {

		public static RegistrationRow from(EventRegistration r) {
			Member m = r.getMember();
			return new RegistrationRow(r.getId(), m == null ? null : m.getId(), m == null ? null : m.getMemberNumber(), r.getFullName(),
					r.getPhone(), r.getEmail(), r.getClub(), r.getCompetitionCategory(), m == null ? null : m.getPhotoUrl(),
					r.getCreatedAt(), m == null);
		}
	}

	/** Admin mendaftarkan peserta non-member (tanpa akun). */
	public record AddGuestRequest(
			@NotBlank(message = "Pilih kategori pertandingan") String competitionCategory,
			@NotBlank(message = "Nama wajib diisi") @Size(max = 100, message = "Nama maksimal 100 karakter") String fullName,
			@Size(max = 20, message = "No. HP maksimal 20 karakter") String phone,
			@Size(max = 100, message = "Asal klub maksimal 100 karakter") String club) {
	}

	/** Member aktif yang bisa ditambahkan admin ke event; registered = sudah terdaftar di kategori ini. */
	public record RegistrationCandidate(Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category,
			boolean registered) {
	}

	public record AddRegistrationsRequest(
			@NotBlank(message = "Pilih kategori pertandingan") String competitionCategory,
			@NotEmpty(message = "Pilih minimal satu member") @Size(max = 1000) List<Long> memberIds) {
	}

	public record AddRegistrationsResult(int added, int skipped) {
	}

	// ===== Pasangan ganda =====

	public record PairRequest(
			@NotNull(message = "Pilih pemain pertama") Long registrationAId,
			@NotNull(message = "Pilih pemain kedua") Long registrationBId) {
	}

	public record PairMember(Long registrationId, Long memberId, String fullName, String photoUrl, boolean guest) {

		/** Nama diambil dari data member terbaru (bukan nama saat mendaftar), agar ikut berubah bila nama member diperbaiki. */
		static PairMember from(EventRegistration r) {
			Member m = r.getMember();
			if (m == null) return new PairMember(r.getId(), null, r.getFullName(), null, true);
			return new PairMember(r.getId(), m.getId(), m.getFullName(), m.getPhotoUrl(), false);
		}
	}

	public record PairResponse(Long id, String category, PairMember a, PairMember b) {

		public static PairResponse from(EventPair p) {
			return new PairResponse(p.getId(), p.getRegistrationA().getCompetitionCategory(),
					PairMember.from(p.getRegistrationA()), PairMember.from(p.getRegistrationB()));
		}
	}

	// ===== Informasi =====

	public record NewsRequest(
			@NotBlank(message = "Judul wajib diisi") @Size(max = 200, message = "Judul maksimal 200 karakter") String title,
			@Size(max = 500, message = "Ringkasan maksimal 500 karakter") String summary,
			String content,
			@NotNull(message = "Tanggal mulai wajib diisi") LocalDate startDate,
			/** Opsional; kosong = berlaku terus. */ LocalDate endDate,
			boolean removeImage) {
	}

	public record NewsDetail(Long id, String title, String summary, String content, String imageUrl, LocalDate startDate,
			LocalDate endDate, NewsStatus status, Instant publishedAt) {

		public static NewsDetail from(News n, LocalDate today) {
			return new NewsDetail(n.getId(), n.getTitle(), n.getSummary(), n.getContent(), n.getImageUrl(), n.getStartDate(),
					n.getEndDate(), NewsStatus.of(n.getStartDate(), n.getEndDate(), today), n.getPublishedAt());
		}
	}

	// ===== Struktur Organisasi =====

	public record PositionRequest(
			@NotBlank(message = "Periode wajib diisi")
			@Pattern(regexp = "^\\d{4} - \\d{4}$", message = "Format periode: 2026 - 2029") String period,
			@Min(value = 1, message = "Baris minimal 1") @Max(value = 30, message = "Baris maksimal 30") int rowNo,
			@Min(value = 1, message = "Kolom minimal 1") @Max(value = 3, message = "Satu baris maksimal 3 jabatan") int colNo,
			@NotBlank(message = "Nama jabatan wajib diisi") @Size(max = 100, message = "Nama jabatan maksimal 100 karakter") String title,
			@NotEmpty(message = "Isi minimal satu nama pengurus") @Size(max = 10, message = "Maksimal 10 pengurus per jabatan")
			List<@Valid @NotNull HolderInput> holders) {
	}

	/**
	 * Satu pengurus di form jabatan.
	 *
	 * @param id          pengurus yang sudah ada (null = baru); fotonya dipertahankan kecuali diganti/dihapus
	 * @param photoIndex  indeks file pada bagian multipart "photos" untuk foto baru
	 * @param removePhoto true = hapus foto lama
	 */
	public record HolderInput(
			Long id,
			@NotBlank(message = "Nama pengurus tidak boleh kosong") @Size(max = 100, message = "Nama pengurus maksimal 100 karakter") String name,
			Integer photoIndex,
			boolean removePhoto) {
	}

	public record HolderResponse(Long id, String name, String photoUrl) {
	}

	public record PositionResponse(Long id, String period, int rowNo, int colNo, String title, List<HolderResponse> holders) {

		public static PositionResponse from(OrgPosition p) {
			List<HolderResponse> holders = p.getHolders().stream().map(h -> new HolderResponse(h.getId(), h.getName(), h.getPhotoUrl())).toList();
			return new PositionResponse(p.getId(), p.getPeriod(), p.getRowNo(), p.getColNo(), p.getTitle(), holders);
		}
	}

	// ===== Sponsor =====

	/** Data form sponsor; logo dikirim terpisah sebagai bagian multipart "image". */
	public record SponsorRequest(
			@NotBlank(message = "Nama sponsor wajib diisi") @Size(max = 100, message = "Nama maksimal 100 karakter") String name,
			@Size(max = 500) @Pattern(regexp = "^$|^https?://.+", message = "Website harus diawali http:// atau https://") String websiteUrl,
			@Min(value = 0, message = "Urutan minimal 0") int sortOrder,
			boolean active,
			/** Kosong = tanpa popup WhatsApp. Boleh 08xx / +62xx / 62xx; disimpan sebagai 62xx. */
			@Size(max = 25, message = "Nomor WhatsApp terlalu panjang") String whatsappNumber,
			@Size(max = 30, message = "Label promo maksimal 30 karakter") String promoBadge,
			@Size(max = 100, message = "Judul popup maksimal 100 karakter") String promoTitle,
			@Size(max = 300, message = "Isi pesan maksimal 300 karakter") String promoMessage,
			@Size(max = 300, message = "Pesan awal WhatsApp maksimal 300 karakter") String whatsappText) {
	}

	public record SponsorResponse(Long id, String name, String logoUrl, String websiteUrl, int sortOrder, boolean active,
			String whatsappNumber, String promoBadge, String promoTitle, String promoMessage, String whatsappText) {

		public static SponsorResponse from(Sponsor s) {
			return new SponsorResponse(s.getId(), s.getName(), s.getLogoUrl(), s.getWebsiteUrl(), s.getSortOrder(), s.isActive(),
					s.getWhatsappNumber(), s.getPromoBadge(), s.getPromoTitle(), s.getPromoMessage(), s.getWhatsappText());
		}
	}

	// ===== Syarat & Ketentuan =====

	/** Data form Syarat & Ketentuan; setiap poin satu baris (tidak boleh berisi enter). */
	public record TermsRequest(
			@NotBlank(message = "Sub judul wajib diisi") @Size(max = 100, message = "Sub judul maksimal 100 karakter") String subtitle,
			@NotBlank(message = "Kalimat pembuka wajib diisi") @Size(max = 1000, message = "Kalimat pembuka maksimal 1000 karakter") String intro,
			@NotEmpty(message = "Isi minimal satu poin ketentuan") @Size(max = 30, message = "Maksimal 30 poin ketentuan")
			List<@NotBlank(message = "Poin ketentuan tidak boleh kosong")
					@Size(max = 500, message = "Satu poin maksimal 500 karakter")
					@Pattern(regexp = "[^\\r\\n]*", message = "Satu poin tidak boleh berisi baris baru") String> items,
			@NotBlank(message = "Kalimat persetujuan wajib diisi") @Size(max = 300, message = "Kalimat persetujuan maksimal 300 karakter") String agreeText) {
	}
}
