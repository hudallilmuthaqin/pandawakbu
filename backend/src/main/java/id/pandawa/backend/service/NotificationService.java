package id.pandawa.backend.service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.NotificationResponse;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.Event;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.News;
import id.pandawa.backend.model.Notification;
import id.pandawa.backend.model.NotificationTemplate;
import id.pandawa.backend.model.NotificationType;
import id.pandawa.backend.model.TrainingMatch;
import id.pandawa.backend.push.PushService;
import id.pandawa.backend.push.PushService.PushMessage;
import id.pandawa.backend.repository.EventRegistrationRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.repository.NotificationRepository;
import id.pandawa.backend.repository.NotificationTemplateRepository;
import lombok.RequiredArgsConstructor;

/**
 * Notifikasi member (lonceng di beranda): membuat notifikasi dari template saat admin menyetujui member,
 * membuat event, atau mempublikasikan informasi, serta saat event dimulai (lihat EventStartNotifier).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

	/** {nama}, {no_member}, dst. */
	public static final Pattern PLACEHOLDER = Pattern.compile("\\{([a-z_]+)\\}");

	private static final Locale INDONESIA = Locale.of("id", "ID");
	private static final DateTimeFormatter DAY_MONTH = DateTimeFormatter.ofPattern("d MMM", INDONESIA);
	private static final DateTimeFormatter FULL_DATE = DateTimeFormatter.ofPattern("d MMM yyyy", INDONESIA);
	private static final Map<MemberCategory, String> CATEGORY_LABELS = Map.of(
			MemberCategory.ATLET, "Anggota", MemberCategory.PELATIH, "Pelatih", MemberCategory.PENGURUS, "Pengurus");

	private final NotificationRepository notificationRepository;
	private final NotificationTemplateRepository templateRepository;
	private final MemberRepository memberRepository;
	private final EventRegistrationRepository registrationRepository;
	private final PushService pushService;

	// ===== Untuk member =====

	@Transactional(readOnly = true)
	public Page<NotificationResponse> list(Long memberId, int page, int size) {
		return notificationRepository.findByMemberIdOrderByCreatedAtDescIdDesc(memberId, PageRequest.of(page, size))
				.map(NotificationResponse::from);
	}

	@Transactional(readOnly = true)
	public long unreadCount(Long memberId) {
		return notificationRepository.countByMemberIdAndReadAtIsNull(memberId);
	}

	public void markRead(Long memberId, Long id) {
		Notification n = notificationRepository.findByIdAndMemberId(id, memberId)
				.orElseThrow(() -> new ResourceNotFoundException("Notifikasi tidak ditemukan"));
		if (n.getReadAt() == null) {
			n.setReadAt(Instant.now());
		}
	}

	public void markAllRead(Long memberId) {
		notificationRepository.markAllRead(memberId, Instant.now());
	}

	// ===== Pemicu notifikasi =====

	/** Pendaftaran member disetujui (No. Member baru saja dibuat). */
	public void memberApproved(Member member) {
		Map<String, String> vars = Map.of(
				"kategori", member.getCategory() == null ? "-" : CATEGORY_LABELS.get(member.getCategory()),
				"no_member", member.getMemberNumber() == null ? "-" : member.getMemberNumber());
		send(NotificationType.MEMBER_APPROVED, List.of(member), vars, "/profil", null);
	}

	/** Event baru: ke semua member aktif (member yang belum disetujui belum bisa mendaftar event). */
	public void eventCreated(Event event) {
		send(NotificationType.EVENT_NEW, memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE)), eventVars(event),
				"/event/" + event.getId(), null);
	}

	/** Informasi baru: ke semua member yang belum dinonaktifkan. */
	public void newsPublished(News news) {
		Map<String, String> vars = Map.of(
				"judul", news.getTitle(),
				"ringkasan", news.getSummary() == null || news.getSummary().isBlank() ? "Ketuk untuk membaca selengkapnya." : news.getSummary());
		send(NotificationType.NEWS_NEW, memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE, MemberStatus.PENDING)), vars,
				"/informasi/" + news.getId(), null);
	}

	/**
	 * Hari pertama event: ke setiap peserta yang terdaftar, sekali saja per event (aman dipanggil berulang).
	 *
	 * @return jumlah notifikasi yang baru dibuat
	 */
	public int eventStarted(Event event) {
		List<Member> participants = registrationRepository.findDistinctMembers(event.getId()).stream()
				.filter(m -> m.getStatus() != MemberStatus.INACTIVE)
				.toList();
		return send(NotificationType.EVENT_START, participants, eventVars(event), "/event/" + event.getId(), "EVENT_START:" + event.getId());
	}

	/** Sesi absensi dibuka: ke semua member aktif, sekali per jam buka (sesi yang ditunda dinotifikasikan lagi). */
	public int attendanceOpened(AttendanceSession session) {
		Map<String, String> vars = Map.of(
				"sesi", session.getTitle(),
				"tanggal", session.getSessionDate().format(FULL_DATE),
				"jam", session.getOpenTime().toString());
		return send(NotificationType.ATTENDANCE_OPEN, memberRepository.findByStatusIn(List.of(MemberStatus.ACTIVE)), vars,
				"/absensi", "ATTENDANCE_OPEN:" + session.getId() + ":" + session.getOpenAt().getEpochSecond());
	}

	/**
	 * Match latihan: MATCH_NEXT (antre berikutnya) atau MATCH_START (mulai). Teks {match} dibuat dari sudut pandang
	 * setiap pemain, mis. "Anda & Sari vs Tono & Eko". Sekali saja per match per jenis.
	 */
	public int trainingMatch(NotificationType type, TrainingMatch match, Map<Long, String> names) {
		List<Long> ids = match.getPlayers().stream().map(TrainingMatch.Player::getMemberId).toList();
		List<Member> recipients = memberRepository.findAllById(ids).stream().filter(m -> m.getStatus() != MemberStatus.INACTIVE).toList();
		Map<String, String> vars = Map.of("lapangan", String.valueOf(match.getCourt()), "sesi", match.getSession().getTitle());
		return send(type, recipients, vars, "/absensi", type.name() + ":" + match.getId(), m -> Map.of("match", matchLine(match, m.getId(), names)));
	}

	/** "Anda & Sari vs Tono & Eko" dari sudut pandang member. */
	static String matchLine(TrainingMatch match, Long memberId, Map<Long, String> names) {
		String mine = match.teamOf(memberId);
		String other = "A".equals(mine) ? "B" : "A";
		String myTeam = match.team(mine).stream().map(id -> id.equals(memberId) ? "Anda" : names.getOrDefault(id, "-"))
				.sorted((x, y) -> "Anda".equals(x) ? -1 : "Anda".equals(y) ? 1 : 0)
				.collect(Collectors.joining(" & "));
		String opponents = match.team(other).stream().map(id -> names.getOrDefault(id, "-")).collect(Collectors.joining(" & "));
		return myTeam + " vs " + opponents;
	}

	// ===== Template =====

	/** Isi {placeholder} dengan nilainya; placeholder yang tidak dikenal dibiarkan apa adanya. */
	public static String render(String template, Map<String, String> vars) {
		Matcher m = PLACEHOLDER.matcher(template);
		StringBuilder out = new StringBuilder();
		while (m.find()) {
			m.appendReplacement(out, Matcher.quoteReplacement(vars.getOrDefault(m.group(1), m.group())));
		}
		m.appendTail(out);
		return out.toString();
	}

	/** Tanggal event gaya aplikasi: "12 Des 2026", "12 – 14 Des 2026", "28 Des 2026 – 2 Jan 2027". */
	static String formatDateRange(LocalDate start, LocalDate end) {
		if (end == null || start.equals(end)) return start.format(FULL_DATE);
		if (start.getYear() != end.getYear()) return start.format(FULL_DATE) + " – " + end.format(FULL_DATE);
		if (start.getMonth() == end.getMonth()) return start.getDayOfMonth() + " – " + end.format(FULL_DATE);
		return start.format(DAY_MONTH) + " – " + end.format(FULL_DATE);
	}

	private static Map<String, String> eventVars(Event event) {
		return Map.of(
				"event", event.getTitle(),
				"tanggal", formatDateRange(event.getStartDate(), event.getEndDate()),
				"lokasi", event.getLocation(),
				"kategori_event", event.getCategory());
	}

	/** Notifikasi fitur Bid untuk satu member (menang, kalah, sudah traktir, lunas, dibatalkan). */
	public void bid(NotificationType type, Member recipient, Map<String, String> vars, String link) {
		send(type, List.of(recipient), vars, link, null);
	}

	/** Buat notifikasi untuk setiap penerima dari template jenis ini (dilewati kalau template dimatikan). */
	private int send(NotificationType type, List<Member> recipients, Map<String, String> vars, String link, String dedupeKey) {
		return send(type, recipients, vars, link, dedupeKey, null);
	}

	/** perMember = variabel tambahan khusus tiap penerima (boleh null). */
	private int send(NotificationType type, List<Member> recipients, Map<String, String> vars, String link, String dedupeKey,
			Function<Member, Map<String, String>> perMember) {
		NotificationTemplate template = templateRepository.findById(type).orElse(null);
		if (template == null || !template.isEnabled() || recipients.isEmpty()) return 0;

		Set<Long> alreadySent = dedupeKey == null ? Set.of()
				: notificationRepository.findRecipientsWithKey(dedupeKey, recipients.stream().map(Member::getId).toList());

		List<Notification> batch = recipients.stream()
				.filter(m -> !alreadySent.contains(m.getId()))
				.map(m -> {
					Map<String, String> all = new HashMap<>(vars);
					all.put("nama", m.getFullName());
					if (perMember != null) all.putAll(perMember.apply(m));
					Notification n = new Notification();
					n.setMemberId(m.getId());
					n.setType(type);
					n.setTitle(truncate(render(template.getTitle(), all), 200));
					n.setBody(truncate(render(template.getBody(), all), 1000));
					n.setLink(link);
					n.setDedupeKey(dedupeKey);
					return n;
				})
				.toList();
		notificationRepository.saveAll(batch);
		// Juga tampil di layar HP bagi member yang mengizinkan notifikasi: dicatat di outbox dalam transaksi ini,
		// dikirim oleh PushOutboxWorker setelah commit (tidak hilang saat restart)
		pushService.enqueue(batch.stream()
				.map(n -> new PushMessage(n.getMemberId(), n.getTitle(), n.getBody(), n.getLink(), n.getType().name()))
				.toList());
		return batch.size();
	}

	private static String truncate(String s, int max) {
		return s.length() <= max ? s : s.substring(0, max - 1) + "…";
	}
}
