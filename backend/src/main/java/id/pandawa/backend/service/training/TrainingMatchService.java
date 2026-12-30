package id.pandawa.backend.service.training;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.TrainingMatchDtos.Board;
import id.pandawa.backend.dto.TrainingMatchDtos.CourtView;
import id.pandawa.backend.dto.TrainingMatchDtos.HistorySession;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchHistory;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchSettings;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchSettingsRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchView;
import id.pandawa.backend.dto.TrainingMatchDtos.MyMatch;
import id.pandawa.backend.dto.TrainingMatchDtos.PlayerRef;
import id.pandawa.backend.dto.TrainingMatchDtos.PlayerState;
import id.pandawa.backend.dto.TrainingMatchDtos.PoolPlayer;
import id.pandawa.backend.dto.TrainingMatchDtos.ResultRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.RoundResult;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleMemberRow;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleRecap;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleSessionRow;
import id.pandawa.backend.dto.TrainingMatchDtos.SuggestRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.Suggestion;
import id.pandawa.backend.dto.TrainingMatchDtos.TeamMember;
import id.pandawa.backend.dto.TrainingMatchDtos.TodayMatches;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.Attendance;
import id.pandawa.backend.model.AttendanceSession;
import id.pandawa.backend.model.AttendanceSessionStatus;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.NotificationType;
import id.pandawa.backend.model.TrainingMatch;
import id.pandawa.backend.model.TrainingMatchStatus;
import id.pandawa.backend.model.TrainingMatchType;
import id.pandawa.backend.repository.AttendanceRepository;
import id.pandawa.backend.repository.AttendanceSessionRepository;
import id.pandawa.backend.repository.ClubInfoRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.repository.TrainingMatchRepository;
import id.pandawa.backend.service.Actor;
import id.pandawa.backend.service.AttendanceService;
import id.pandawa.backend.service.NotificationService;
import lombok.RequiredArgsConstructor;

/**
 * Match latihan: admin menyusun match dari member yang sudah absen di sesi, match antre per lapangan, lalu dimulai &
 * diselesaikan dengan skor (opsional) dan jumlah kok (wajib). Kok satu match dihitung penuh untuk setiap pemainnya.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class TrainingMatchService {

	private final AttendanceSessionRepository sessionRepository;
	private final AttendanceRepository attendanceRepository;
	private final TrainingMatchRepository matchRepository;
	private final MemberRepository memberRepository;
	private final ClubInfoRepository clubInfoRepository;
	private final NotificationService notificationService;

	// ===== Pengaturan =====

	@Transactional(readOnly = true)
	public MatchSettings settings() {
		return MatchSettings.from(club());
	}

	public MatchSettings saveSettings(MatchSettingsRequest r) {
		ClubInfo c = club();
		c.setTrainingCourts(r.courts());
		c.setTrainingCourtsLocked(r.courtsLocked());
		c.setTrainingMatchType(r.type());
		c.setTrainingGenderRule(r.genderRule());
		c.setTrainingCategoryRule(r.categoryRule());
		c.setTrainingPreferLeast(r.preferLeast());
		c.setTrainingAvoidPartner(r.avoidPartner());
		c.setTrainingAvoidOpponent(r.avoidOpponent());
		return MatchSettings.from(c);
	}

	// ===== Papan match (admin) =====

	@Transactional(readOnly = true)
	public Board board(Long sessionId) {
		return buildBoard(session(sessionId));
	}

	public Board setCourts(Long sessionId, int courts) {
		AttendanceSession s = session(sessionId);
		boolean used = matchRepository.findBySession(sessionId).stream()
				.anyMatch(m -> m.getStatus() != TrainingMatchStatus.DONE && m.getCourt() > courts);
		if (used) throw new ConflictException("Masih ada match yang main / antre di lapangan " + (courts + 1) + " ke atas.");
		s.setCourts(courts);
		return buildBoard(s);
	}

	public Board setResting(Long sessionId, Long memberId, boolean resting) {
		AttendanceSession s = session(sessionId);
		Attendance a = attendanceRepository.findBySession(sessionId).stream()
				.filter(x -> x.getMember().getId().equals(memberId)).findFirst()
				.orElseThrow(() -> new ResourceNotFoundException("Member ini belum absen di sesi ini"));
		if (resting && matchRepository.findBySession(sessionId).stream()
				.anyMatch(m -> m.getStatus() != TrainingMatchStatus.DONE && m.involves(memberId))) {
			throw new ConflictException(a.getMember().getFullName() + " masih ada di match yang main / antre.");
		}
		a.setResting(resting);
		return buildBoard(s);
	}

	public Board create(Long sessionId, MatchRequest r, Actor by) {
		AttendanceSession s = editable(sessionId);
		List<TrainingMatch> matches = matchRepository.findBySession(sessionId);
		validate(s, r, matches, null);
		TrainingMatch m = new TrainingMatch();
		m.setSession(s);
		m.setStatus(TrainingMatchStatus.QUEUED);
		stamp(m, by);
		apply(m, r);
		matchRepository.saveAndFlush(m);
		notifyQueueHeads(s);
		return buildBoard(s);
	}

	public Board update(Long sessionId, Long matchId, MatchRequest r) {
		AttendanceSession s = editable(sessionId);
		TrainingMatch m = match(sessionId, matchId);
		if (m.getStatus() != TrainingMatchStatus.QUEUED) throw new ConflictException("Hanya match yang masih antre yang bisa diubah.");
		validate(s, r, matchRepository.findBySession(sessionId), m.getId());
		apply(m, r);
		matchRepository.flush();
		notifyQueueHeads(s);
		return buildBoard(s);
	}

	@Transactional(readOnly = true)
	public Suggestion suggest(Long sessionId, SuggestRequest r) {
		AttendanceSession s = session(sessionId);
		List<TrainingMatch> matches = matchRepository.findBySession(sessionId);
		List<Long> fixedA = r.teamA() == null ? List.of() : r.teamA();
		List<Long> fixedB = r.teamB() == null ? List.of() : r.teamB();
		Set<Long> fixed = new HashSet<>(fixedA);
		fixed.addAll(fixedB);
		Context ctx = context(s, matches, r.matchId());
		Map<Long, MatchMaker.Candidate> byId = ctx.allCandidates();
		List<MatchMaker.Candidate> pool = ctx.pool().stream().filter(c -> !fixed.contains(c.memberId())).toList();
		MatchMaker.Result result = MatchMaker.pick(r.type(), pool,
				fixedA.stream().map(byId::get).filter(Objects::nonNull).toList(),
				fixedB.stream().map(byId::get).filter(Objects::nonNull).toList(),
				ctx.rules(), ctx.history())
				.orElseThrow(() -> new ConflictException("Pemain di daftar tunggu tidak cukup / tidak ada yang cocok dengan aturan acak."));
		return new Suggestion(ids(result.teamA()), ids(result.teamB()));
	}

	/** Buat satu match baru di setiap lapangan dari pemain yang sedang menunggu. */
	public RoundResult round(Long sessionId, Actor by) {
		AttendanceSession s = editable(sessionId);
		TrainingMatchType type = club().getTrainingMatchType();
		int created = 0;
		// Lapangan yang paling longgar (kosong & tanpa antrean) diisi lebih dulu
		List<TrainingMatch> existing = matchRepository.findBySession(sessionId);
		List<Integer> courts = new ArrayList<>();
		for (int c = 1; c <= s.getCourts(); c++) courts.add(c);
		courts.sort(Comparator.comparingLong((Integer c) -> existing.stream()
				.filter(m -> m.getCourt() == c && m.getStatus() != TrainingMatchStatus.DONE).count()).thenComparing(c -> c));
		for (int court : courts) {
			Context ctx = context(s, matchRepository.findBySession(sessionId), null);
			Optional<MatchMaker.Result> pick = MatchMaker.pick(type, ctx.pool(), List.of(), List.of(), ctx.rules(), ctx.history());
			if (pick.isEmpty()) break;
			TrainingMatch m = new TrainingMatch();
			m.setSession(s);
			m.setStatus(TrainingMatchStatus.QUEUED);
			stamp(m, by);
			apply(m, new MatchRequest(court, type, ids(pick.get().teamA()), ids(pick.get().teamB())));
			matchRepository.saveAndFlush(m);
			created++;
		}
		if (created == 0) throw new ConflictException("Pemain di daftar tunggu tidak cukup / tidak ada yang cocok dengan aturan acak.");
		notifyQueueHeads(s);
		return new RoundResult(created, buildBoard(s));
	}

	public Board start(Long sessionId, Long matchId) {
		AttendanceSession s = editable(sessionId);
		TrainingMatch m = match(sessionId, matchId);
		if (m.getStatus() != TrainingMatchStatus.QUEUED) throw new ConflictException("Match ini tidak sedang antre.");
		List<TrainingMatch> matches = matchRepository.findBySession(sessionId);
		if (matches.stream().anyMatch(x -> x.getCourt() == m.getCourt() && x.getStatus() == TrainingMatchStatus.PLAYING)) {
			throw new ConflictException("Lapangan " + m.getCourt() + " masih dipakai. Selesaikan match yang sedang main dulu.");
		}
		Set<Long> playingNow = matches.stream().filter(x -> x.getStatus() == TrainingMatchStatus.PLAYING)
				.flatMap(x -> x.getPlayers().stream().map(TrainingMatch.Player::getMemberId)).collect(Collectors.toSet());
		if (m.getPlayers().stream().anyMatch(p -> playingNow.contains(p.getMemberId()))) {
			throw new ConflictException("Ada pemain match ini yang masih main di lapangan lain.");
		}
		m.setStatus(TrainingMatchStatus.PLAYING);
		m.setStartedAt(Instant.now());
		try {
			matchRepository.saveAndFlush(m);
		} catch (DataIntegrityViolationException e) {
			throw new ConflictException("Lapangan " + m.getCourt() + " masih dipakai.");
		}
		notificationService.trainingMatch(NotificationType.MATCH_START, m, names(List.of(m)));
		notifyQueueHeads(s);
		return buildBoard(s);
	}

	public Board setShuttles(Long sessionId, Long matchId, int shuttles) {
		AttendanceSession s = session(sessionId);
		TrainingMatch m = match(sessionId, matchId);
		if (m.getStatus() == TrainingMatchStatus.QUEUED) throw new ConflictException("Match belum dimulai.");
		if (m.getStatus() == TrainingMatchStatus.DONE && shuttles < 1) throw new FieldValidationException("shuttles", "Kok minimal 1");
		m.setShuttles(shuttles);
		return buildBoard(s);
	}

	/** Selesaikan match (atau koreksi hasil match yang sudah selesai). */
	public Board finish(Long sessionId, Long matchId, ResultRequest r) {
		AttendanceSession s = session(sessionId);
		TrainingMatch m = match(sessionId, matchId);
		if (m.getStatus() == TrainingMatchStatus.QUEUED) throw new ConflictException("Match belum dimulai.");
		if ((r.scoreA() == null) != (r.scoreB() == null)) {
			throw new FieldValidationException(r.scoreA() == null ? "scoreA" : "scoreB", "Isi skor kedua tim, atau kosongkan keduanya");
		}
		m.setScoreA(r.scoreA());
		m.setScoreB(r.scoreB());
		m.setShuttles(r.shuttles());
		if (m.getStatus() == TrainingMatchStatus.PLAYING) {
			m.setStatus(TrainingMatchStatus.DONE);
			m.setFinishedAt(Instant.now());
		}
		matchRepository.flush();
		return buildBoard(s);
	}

	public Board delete(Long sessionId, Long matchId) {
		AttendanceSession s = session(sessionId);
		matchRepository.delete(match(sessionId, matchId));
		matchRepository.flush();
		notifyQueueHeads(s);
		return buildBoard(s);
	}

	// ===== Rekap kok (admin) =====

	@Transactional(readOnly = true)
	public ShuttleRecap shuttleRecap(LocalDate from, LocalDate to, MemberCategory category) {
		if (to.isBefore(from)) throw new FieldValidationException("to", "Tanggal akhir tidak boleh sebelum tanggal awal");
		List<AttendanceSession> sessions = sessionRepository.findHeldBetween(from, to);
		List<Long> sessionIds = sessions.stream().map(AttendanceSession::getId).toList();
		List<TrainingMatch> done = sessionIds.isEmpty() ? List.of()
				: matchRepository.findBySessions(sessionIds).stream().filter(m -> m.getStatus() == TrainingMatchStatus.DONE).toList();
		List<Attendance> attendances = sessionIds.isEmpty() ? List.of() : attendanceRepository.findBySessions(sessionIds);

		Map<Long, int[]> perMember = new HashMap<>(); // [match, kok]
		for (TrainingMatch m : done) {
			for (TrainingMatch.Player p : m.getPlayers()) {
				int[] v = perMember.computeIfAbsent(p.getMemberId(), k -> new int[2]);
				v[0]++;
				v[1] += m.getShuttles();
			}
		}
		Map<Long, Long> sessionsPerMember = attendances.stream()
				.collect(Collectors.groupingBy(a -> a.getMember().getId(), Collectors.counting()));
		// Kok dari "Detail Absensi" (diisi pengurus / admin per member)
		Map<Long, Integer> attendanceKok = attendances.stream().filter(a -> a.getShuttles() > 0)
				.collect(Collectors.groupingBy(a -> a.getMember().getId(), Collectors.summingInt(Attendance::getShuttles)));
		attendanceKok.keySet().forEach(id -> perMember.computeIfAbsent(id, k -> new int[2]));
		Map<Long, Member> members = memberRepository.findAllById(perMember.keySet()).stream()
				.collect(Collectors.toMap(Member::getId, Function.identity()));
		List<ShuttleMemberRow> rows = perMember.entrySet().stream()
				.filter(e -> members.containsKey(e.getKey()))
				.map(e -> {
					Member mb = members.get(e.getKey());
					int fromAttendance = attendanceKok.getOrDefault(mb.getId(), 0);
					return new ShuttleMemberRow(mb.getId(), mb.getFullName(), mb.getMemberNumber(), mb.getPhotoUrl(), mb.getCategory(),
							e.getValue()[0], sessionsPerMember.getOrDefault(mb.getId(), 0L).intValue(), e.getValue()[1], fromAttendance,
							e.getValue()[1] + fromAttendance);
				})
				.filter(r -> category == null || r.category() == category)
				.sorted(Comparator.comparingInt(ShuttleMemberRow::shuttles).reversed()
						.thenComparing(ShuttleMemberRow::fullName, String.CASE_INSENSITIVE_ORDER))
				.toList();

		Map<Long, List<TrainingMatch>> bySession = done.stream().collect(Collectors.groupingBy(m -> m.getSession().getId()));
		Map<Long, Integer> attendanceKokPerSession = attendances.stream()
				.collect(Collectors.groupingBy(a -> a.getSession().getId(), Collectors.summingInt(Attendance::getShuttles)));
		List<ShuttleSessionRow> sessionRows = sessions.stream()
				.map(s -> {
					List<TrainingMatch> ms = bySession.getOrDefault(s.getId(), List.of());
					int fromMatches = ms.stream().mapToInt(TrainingMatch::getShuttles).sum();
					int fromAttendance = attendanceKokPerSession.getOrDefault(s.getId(), 0);
					return new ShuttleSessionRow(s.getId(), s.getTitle(), s.getSessionDate(), ms.size(), fromMatches, fromAttendance,
							fromMatches + fromAttendance);
				})
				.toList();
		int matchKok = done.stream().mapToInt(TrainingMatch::getShuttles).sum();
		// Total kok absensi mengikuti filter kategori, sama seperti baris member
		int attendanceTotal = attendances.stream()
				.filter(a -> category == null || a.getMember().getCategory() == category)
				.mapToInt(Attendance::getShuttles).sum();
		double avg = done.isEmpty() ? 0 : Math.round(matchKok * 10.0 / done.size()) / 10.0;
		return new ShuttleRecap(from, to, matchKok + attendanceTotal, matchKok, attendanceTotal, done.size(), avg, rows, sessionRows);
	}

	// ===== Member (hanya data miliknya) =====

	/** Match member di sesi hari ini yang sudah ia hadiri (sesi terbaru); null bila belum absen hari ini. */
	@Transactional(readOnly = true)
	public TodayMatches today(Long memberId) {
		LocalDate today = LocalDate.now(AttendanceService.JAKARTA);
		// Sesi berjalan = sesi hari ini + sesi yang sedang dibuka (walau tanggalnya berbeda)
		Map<Long, AttendanceSession> byId = new LinkedHashMap<>();
		sessionRepository.findHeldBetween(today, today).forEach(x -> byId.put(x.getId(), x));
		sessionRepository.findOpen().forEach(x -> byId.putIfAbsent(x.getId(), x));
		List<AttendanceSession> sessions = new ArrayList<>(byId.values());
		if (sessions.isEmpty()) return null;
		List<Long> sessionIds = sessions.stream().map(AttendanceSession::getId).toList();
		List<Attendance> mine = attendanceRepository.findByMemberAndSessions(memberId, sessionIds);
		// Semua match hari ini di semua sesi hari ini (sama dengan hitungan Riwayat Match)
		List<TrainingMatch> all = matchRepository.findBySessions(sessionIds);
		List<TrainingMatch> myAll = all.stream().filter(m -> m.involves(memberId)).toList();
		if (mine.isEmpty() && myAll.isEmpty()) return null;
		// Sesi utama: yang punya match aktif milik member, kalau tidak ada: sesi terakhir yang ia hadiri
		AttendanceSession s = myAll.stream().filter(m -> m.getStatus() != TrainingMatchStatus.DONE)
				.map(TrainingMatch::getSession).findFirst()
				.or(() -> mine.stream().map(Attendance::getSession).max(Comparator.comparing(AttendanceSession::getId)))
				.orElseGet(() -> myAll.get(myAll.size() - 1).getSession());
		Attendance attendance = mine.stream().filter(a -> a.getSession().getId().equals(s.getId())).findFirst().orElse(null);
		Map<Long, String> names = names(myAll);
		List<MyMatch> matches = myAll.stream()
				.map(m -> myMatch(m, memberId, names, all.stream().filter(x -> x.getSession().getId().equals(m.getSession().getId())).toList()))
				.sorted(Comparator.comparing((MyMatch m) -> m.status() == TrainingMatchStatus.DONE)
						.thenComparing(MyMatch::id, Comparator.reverseOrder()))
				.toList();
		MyMatch current = matches.stream().filter(m -> m.status() == TrainingMatchStatus.PLAYING).findFirst()
				.or(() -> matches.stream().filter(m -> m.status() == TrainingMatchStatus.QUEUED).min(Comparator.comparing(MyMatch::id)))
				.orElse(null);
		PlayerState state = current != null
				? (current.status() == TrainingMatchStatus.PLAYING ? PlayerState.PLAYING : PlayerState.QUEUED)
				: attendance != null && attendance.isResting() ? PlayerState.RESTING : PlayerState.WAITING;
		List<MyMatch> done = matches.stream().filter(m -> m.status() == TrainingMatchStatus.DONE).toList();
		// Kok = kok dari match yang selesai + kok yang diisi pengurus / admin di "Detail Absensi"
		int kok = done.stream().mapToInt(MyMatch::shuttles).sum() + mine.stream().mapToInt(Attendance::getShuttles).sum();
		return new TodayMatches(s.getId(), s.getTitle(), s.getSessionDate(), state, current, done.size(),
				(int) done.stream().filter(m -> "WIN".equals(m.result())).count(), kok, matches);
	}

	@Transactional(readOnly = true)
	public MatchHistory history(Long memberId, LocalDate from, LocalDate to) {
		if (to.isBefore(from)) throw new FieldValidationException("to", "Tanggal akhir tidak boleh sebelum tanggal awal");
		List<AttendanceSession> sessions = sessionRepository.findHeldBetween(from, to);
		List<TrainingMatch> mine = sessions.isEmpty() ? List.of()
				: matchRepository.findByMemberAndSessions(memberId, sessions.stream().map(AttendanceSession::getId).toList()).stream()
						.filter(m -> m.getStatus() == TrainingMatchStatus.DONE).toList();
		Map<Long, String> names = names(mine);
		Map<Long, List<TrainingMatch>> bySession = mine.stream().collect(Collectors.groupingBy(m -> m.getSession().getId()));
		// Kok dari "Detail Absensi" per sesi (diisi pengurus / admin)
		Map<Long, Integer> attendanceKok = sessions.isEmpty() ? Map.of()
				: attendanceRepository.findByMemberAndSessions(memberId, sessions.stream().map(AttendanceSession::getId).toList()).stream()
						.collect(Collectors.groupingBy(a -> a.getSession().getId(), Collectors.summingInt(Attendance::getShuttles)));
		List<HistorySession> rows = new ArrayList<>();
		for (AttendanceSession s : sessions) {
			List<TrainingMatch> ms = bySession.getOrDefault(s.getId(), List.of());
			int fromAttendance = attendanceKok.getOrDefault(s.getId(), 0);
			if (ms.isEmpty() && fromAttendance == 0) continue;
			List<MyMatch> list = ms.stream().map(m -> myMatch(m, memberId, names, ms))
					.sorted(Comparator.comparing(MyMatch::id).reversed()).toList();
			rows.add(new HistorySession(s.getId(), s.getTitle(), s.getSessionDate(), list.size(),
					(int) list.stream().filter(m -> "WIN".equals(m.result())).count(),
					list.stream().mapToInt(MyMatch::shuttles).sum() + fromAttendance, list));
		}
		return new MatchHistory(from, to, rows.stream().mapToInt(HistorySession::played).sum(),
				rows.stream().mapToInt(HistorySession::wins).sum(), rows.stream().mapToInt(HistorySession::shuttles).sum(), rows);
	}

	// ===== Helper =====

	private record Context(List<MatchMaker.Candidate> pool, Map<Long, MatchMaker.Candidate> allCandidates, MatchMaker.Rules rules,
			MatchMaker.History history) {
	}

	/** Pemain tersedia (hadir, tidak istirahat, tidak main / antre) urut prioritas; exceptMatch = match yang sedang diubah. */
	private Context context(AttendanceSession s, List<TrainingMatch> matches, Long exceptMatch) {
		ClubInfo c = club();
		Map<Long, Integer> played = playedCounts(matches);
		Set<Long> busy = busy(matches, exceptMatch);
		List<Attendance> attendances = attendanceRepository.findBySession(s.getId());
		Map<Long, MatchMaker.Candidate> all = new LinkedHashMap<>();
		for (Attendance a : attendances) {
			Member m = a.getMember();
			all.put(m.getId(), new MatchMaker.Candidate(m.getId(), m.getGender(), m.getCategory(), played.getOrDefault(m.getId(), 0)));
		}
		List<MatchMaker.Candidate> pool = new ArrayList<>(attendances.stream()
				.filter(a -> a.getMember().getStatus() == MemberStatus.ACTIVE)
				.filter(a -> !a.isResting() && !busy.contains(a.getMember().getId()))
				.map(a -> all.get(a.getMember().getId()))
				.toList());
		// Acak dulu agar hasil tidak selalu sama, lalu (bila diatur) utamakan yang paling jarang main
		Collections.shuffle(pool);
		if (c.isTrainingPreferLeast()) pool.sort(Comparator.comparingInt(MatchMaker.Candidate::played));

		Map<String, Integer> partners = new HashMap<>();
		Map<String, Integer> opponents = new HashMap<>();
		for (TrainingMatch m : matches) {
			if (Objects.equals(m.getId(), exceptMatch)) continue;
			List<Long> a = m.team("A");
			List<Long> b = m.team("B");
			if (a.size() == 2) partners.merge(MatchMaker.History.key(a.get(0), a.get(1)), 1, Integer::sum);
			if (b.size() == 2) partners.merge(MatchMaker.History.key(b.get(0), b.get(1)), 1, Integer::sum);
			for (Long x : a) for (Long y : b) opponents.merge(MatchMaker.History.key(x, y), 1, Integer::sum);
		}
		MatchMaker.Rules rules = new MatchMaker.Rules(c.getTrainingGenderRule(), c.getTrainingCategoryRule(),
				c.isTrainingPreferLeast(), c.isTrainingAvoidPartner(), c.isTrainingAvoidOpponent());
		return new Context(pool, all, rules, new MatchMaker.History(partners, opponents));
	}

	private void validate(AttendanceSession s, MatchRequest r, List<TrainingMatch> matches, Long exceptMatch) {
		if (r.court() > s.getCourts()) throw new FieldValidationException("court", "Lapangan " + r.court() + " tidak dipakai di sesi ini");
		int perTeam = r.type().perTeam();
		if (r.teamA().size() != perTeam || r.teamB().size() != perTeam) {
			throw new FieldValidationException("teamA", r.type() == TrainingMatchType.SINGLES
					? "Tunggal: isi 1 pemain di setiap tim" : "Ganda: isi 2 pemain di setiap tim");
		}
		List<Long> ids = new ArrayList<>(r.teamA());
		ids.addAll(r.teamB());
		if (ids.stream().anyMatch(Objects::isNull) || new HashSet<>(ids).size() != ids.size()) {
			throw new FieldValidationException("teamA", "Satu pemain hanya boleh dipilih sekali");
		}
		Map<Long, Attendance> present = attendanceRepository.findBySession(s.getId()).stream()
				.collect(Collectors.toMap(a -> a.getMember().getId(), Function.identity()));
		Set<Long> busy = busy(matches, exceptMatch);
		for (Long id : ids) {
			Attendance a = present.get(id);
			if (a == null) throw new FieldValidationException("teamA", "Ada pemain yang belum absen di sesi ini");
			if (a.getMember().getStatus() != MemberStatus.ACTIVE) {
				throw new FieldValidationException("teamA", a.getMember().getFullName() + " bukan member aktif");
			}
			if (a.isResting()) throw new FieldValidationException("teamA", a.getMember().getFullName() + " sedang istirahat");
			if (busy.contains(id)) throw new FieldValidationException("teamA", a.getMember().getFullName() + " sudah ada di match lain yang main / antre");
		}
	}

	private static void apply(TrainingMatch m, MatchRequest r) {
		m.setCourt(r.court());
		m.setType(r.type());
		m.getPlayers().clear();
		for (int i = 0; i < r.teamA().size(); i++) m.getPlayers().add(new TrainingMatch.Player(r.teamA().get(i), "A", (short) (i + 1)));
		for (int i = 0; i < r.teamB().size(); i++) m.getPlayers().add(new TrainingMatch.Player(r.teamB().get(i), "B", (short) (i + 1)));
	}

	/** Kirim "Bersiap, Anda main berikutnya" ke pemain antrean terdepan setiap lapangan (sekali per match). */
	private void notifyQueueHeads(AttendanceSession s) {
		List<TrainingMatch> matches = matchRepository.findBySession(s.getId());
		Map<Integer, TrainingMatch> heads = new HashMap<>();
		for (TrainingMatch m : matches) {
			if (m.getStatus() == TrainingMatchStatus.QUEUED) heads.putIfAbsent(m.getCourt(), m);
		}
		if (heads.isEmpty()) return;
		Map<Long, String> names = names(heads.values());
		heads.values().forEach(m -> notificationService.trainingMatch(NotificationType.MATCH_NEXT, m, names));
	}

	private Board buildBoard(AttendanceSession s) {
		List<TrainingMatch> matches = matchRepository.findBySession(s.getId());
		List<Attendance> attendances = attendanceRepository.findBySession(s.getId());
		Map<Long, Member> members = new HashMap<>();
		attendances.forEach(a -> members.put(a.getMember().getId(), a.getMember()));
		Set<Long> missing = matches.stream().flatMap(m -> m.getPlayers().stream().map(TrainingMatch.Player::getMemberId))
				.filter(id -> !members.containsKey(id)).collect(Collectors.toSet());
		if (!missing.isEmpty()) memberRepository.findAllById(missing).forEach(m -> members.put(m.getId(), m));

		List<CourtView> courts = new ArrayList<>();
		for (int court = 1; court <= s.getCourts(); court++) {
			final int c = court;
			MatchView playing = matches.stream().filter(m -> m.getCourt() == c && m.getStatus() == TrainingMatchStatus.PLAYING)
					.findFirst().map(m -> view(m, members)).orElse(null);
			List<MatchView> queue = matches.stream().filter(m -> m.getCourt() == c && m.getStatus() == TrainingMatchStatus.QUEUED)
					.map(m -> view(m, members)).toList();
			courts.add(new CourtView(court, playing, queue));
		}

		Map<Long, Integer> played = playedCounts(matches);
		Map<Long, Integer> shuttles = new HashMap<>();
		Set<Long> playingNow = new HashSet<>();
		Set<Long> queued = new HashSet<>();
		for (TrainingMatch m : matches) {
			for (TrainingMatch.Player p : m.getPlayers()) {
				switch (m.getStatus()) {
					case PLAYING -> playingNow.add(p.getMemberId());
					case QUEUED -> queued.add(p.getMemberId());
					case DONE -> shuttles.merge(p.getMemberId(), m.getShuttles(), Integer::sum);
				}
			}
		}
		List<PoolPlayer> players = attendances.stream()
				.map(a -> {
					Member m = a.getMember();
					PlayerState state = playingNow.contains(m.getId()) ? PlayerState.PLAYING
							: queued.contains(m.getId()) ? PlayerState.QUEUED
									: a.isResting() ? PlayerState.RESTING : PlayerState.WAITING;
					return new PoolPlayer(m.getId(), m.getFullName(), m.getPhotoUrl(), m.getGender(), m.getCategory(), a.getAttendedAt(),
							played.getOrDefault(m.getId(), 0), shuttles.getOrDefault(m.getId(), 0), state);
				})
				.sorted(Comparator.comparingInt(PoolPlayer::played).thenComparing(PoolPlayer::attendedAt))
				.toList();
		List<MatchView> history = matches.stream().filter(m -> m.getStatus() == TrainingMatchStatus.DONE)
				.sorted(Comparator.comparing(TrainingMatch::getFinishedAt, Comparator.nullsLast(Comparator.reverseOrder())))
				.map(m -> view(m, members)).toList();
		int done = (int) matches.stream().filter(m -> m.getStatus() == TrainingMatchStatus.DONE).count();
		int kok = matches.stream().filter(m -> m.getStatus() != TrainingMatchStatus.QUEUED).mapToInt(TrainingMatch::getShuttles).sum();
		return new Board(s.getId(), s.getTitle(), s.getSessionDate(), s.status(), s.getCourts(), attendances.size(), done, kok,
				club().getTrainingMatchType(), courts, players, history, s.getCreatedBy(), s.isCreatedByPengurus(),
				club().isTrainingCourtsLocked());
	}

	private static void stamp(TrainingMatch m, Actor by) {
		m.setCreatedBy(by.name());
		m.setCreatedByPengurus(by.pengurus());
	}

	private static MatchView view(TrainingMatch m, Map<Long, Member> members) {
		Function<Long, PlayerRef> ref = id -> {
			Member mb = members.get(id);
			return mb == null ? new PlayerRef(id, "(member dihapus)", null, null, null)
					: new PlayerRef(id, mb.getFullName(), mb.getPhotoUrl(), mb.getGender(), mb.getCategory());
		};
		return new MatchView(m.getId(), m.getCourt(), m.getType(), m.getStatus(), m.team("A").stream().map(ref).toList(),
				m.team("B").stream().map(ref).toList(), m.getScoreA(), m.getScoreB(), m.getShuttles(), m.getStartedAt(), m.getFinishedAt(),
				m.getCreatedBy(), m.isCreatedByPengurus());
	}

	private static MyMatch myMatch(TrainingMatch m, Long memberId, Map<Long, String> names, List<TrainingMatch> sessionMatches) {
		String mine = m.teamOf(memberId);
		String other = "A".equals(mine) ? "B" : "A";
		Function<Long, TeamMember> tm = id -> new TeamMember(id, names.getOrDefault(id, "-"), id.equals(memberId));
		List<TeamMember> myTeam = m.team(mine).stream().map(tm).sorted(Comparator.comparing(t -> !t.me())).toList();
		Integer myScore = "A".equals(mine) ? m.getScoreA() : m.getScoreB();
		Integer oppScore = "A".equals(mine) ? m.getScoreB() : m.getScoreA();
		String winner = m.winner();
		String result = m.getStatus() != TrainingMatchStatus.DONE || winner == null ? null : winner.equals(mine) ? "WIN" : "LOSE";
		Integer position = null;
		if (m.getStatus() == TrainingMatchStatus.QUEUED) {
			position = (int) sessionMatches.stream()
					.filter(x -> x.getCourt() == m.getCourt() && x.getStatus() == TrainingMatchStatus.QUEUED && x.getId() <= m.getId())
					.count();
		}
		return new MyMatch(m.getId(), m.getCourt(), m.getType(), m.getStatus(), myTeam, m.team(other).stream().map(tm).toList(),
				myScore, oppScore, result, m.getShuttles(), position, m.getStartedAt(), m.getFinishedAt());
	}

	private Map<Long, String> names(java.util.Collection<TrainingMatch> matches) {
		Set<Long> ids = matches.stream().flatMap(m -> m.getPlayers().stream().map(TrainingMatch.Player::getMemberId)).collect(Collectors.toSet());
		return ids.isEmpty() ? Map.of()
				: memberRepository.findAllById(ids).stream().collect(Collectors.toMap(Member::getId, Member::getFullName));
	}

	/** Jumlah match yang sudah / sedang dimainkan per member. */
	private static Map<Long, Integer> playedCounts(List<TrainingMatch> matches) {
		Map<Long, Integer> played = new HashMap<>();
		matches.stream().filter(m -> m.getStatus() != TrainingMatchStatus.QUEUED)
				.forEach(m -> m.getPlayers().forEach(p -> played.merge(p.getMemberId(), 1, Integer::sum)));
		return played;
	}

	private static Set<Long> busy(List<TrainingMatch> matches, Long exceptMatch) {
		return matches.stream()
				.filter(m -> m.getStatus() != TrainingMatchStatus.DONE && !Objects.equals(m.getId(), exceptMatch))
				.flatMap(m -> m.getPlayers().stream().map(TrainingMatch.Player::getMemberId))
				.collect(Collectors.toSet());
	}

	private static List<Long> ids(List<MatchMaker.Candidate> list) {
		return list.stream().map(MatchMaker.Candidate::memberId).toList();
	}

	private AttendanceSession editable(Long sessionId) {
		AttendanceSession s = session(sessionId);
		if (s.status() == AttendanceSessionStatus.SCHEDULED) throw new ConflictException("Sesi belum dibuka.");
		return s;
	}

	private AttendanceSession session(Long id) {
		return sessionRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Sesi absensi tidak ditemukan"));
	}

	private TrainingMatch match(Long sessionId, Long matchId) {
		return matchRepository.findByIdAndSessionId(matchId, sessionId)
				.orElseThrow(() -> new ResourceNotFoundException("Match tidak ditemukan"));
	}

	private ClubInfo club() {
		return clubInfoRepository.findAll().stream().findFirst()
				.orElseThrow(() -> new IllegalStateException("Data info klub belum ada"));
	}
}
