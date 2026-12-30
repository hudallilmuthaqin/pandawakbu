package id.pandawa.backend.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.BidDtos.Board;
import id.pandawa.backend.dto.BidDtos.CreateRequest;
import id.pandawa.backend.dto.BidDtos.Join;
import id.pandawa.backend.dto.BidDtos.Person;
import id.pandawa.backend.exception.ConflictException;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.model.EventMatch;
import id.pandawa.backend.model.MatchBid;
import id.pandawa.backend.model.MatchBidJoin;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.model.MemberStatus;
import id.pandawa.backend.model.NotificationType;
import id.pandawa.backend.repository.ClubInfoRepository;
import id.pandawa.backend.repository.EventMatchRepository;
import id.pandawa.backend.repository.MatchBidJoinRepository;
import id.pandawa.backend.repository.MatchBidRepository;
import id.pandawa.backend.repository.MemberRepository;
import lombok.RequiredArgsConstructor;

/**
 * Fitur "Bid" (tantangan traktiran) di pertandingan event. Pembuat menjagokan satu pasangan dengan taruhan traktiran;
 * member lain join = menjagokan lawannya. Setelah admin mengisi hasil, yang kalah mentraktir yang menang
 * (pembuat kalah = mentraktir setiap yang join). Aplikasi hanya mencatat, tanpa uang / pembayaran.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class BidService {

	private final MatchBidRepository bidRepository;
	private final MatchBidJoinRepository joinRepository;
	private final EventMatchRepository matchRepository;
	private final MemberRepository memberRepository;
	private final ClubInfoRepository clubInfoRepository;
	private final NotificationService notificationService;
	private final ActivityLogger activity;

	// ===== Baca =====

	@Transactional(readOnly = true)
	public Board board(Long eventId, Long matchId, Long memberId) {
		EventMatch m = match(eventId, matchId);
		Member me = member(memberId);
		boolean enabled = club().isBidEnabled();
		String result = result(m);
		boolean open = enabled && isOpen(m, result);
		String reason = !enabled ? "Fitur Bid sedang dimatikan admin." : !open ? null : participationProblem(m, me);
		List<id.pandawa.backend.dto.BidDtos.Bid> bids = new ArrayList<>();
		for (MatchBid b : bidRepository.findByMatch(matchId)) bids.add(view(b, m, me, result, open && reason == null));
		return new Board(enabled, open, reason, m.getTeamA(), m.getTeamB(), result, bids);
	}

	// ===== Aksi member =====

	public Board create(Long eventId, Long matchId, Long memberId, CreateRequest r) {
		EventMatch m = match(eventId, matchId);
		Member me = member(memberId);
		requireOpen(m, me);
		MatchBid b = new MatchBid();
		b.setMatch(m);
		b.setCreator(me);
		b.setStake(r.stake().trim());
		b.setSide(r.side());
		bidRepository.saveAndFlush(b);
		activity.log(me.getId(), ActivityCategory.EVENT, "Membuka bid",
				b.getStake() + " · jagokan " + label(m, r.side()) + " · " + matchLabel(m));
		return board(eventId, matchId, memberId);
	}

	public Board delete(Long eventId, Long matchId, Long bidId, Long memberId) {
		EventMatch m = match(eventId, matchId);
		MatchBid b = bid(matchId, bidId);
		if (!b.getCreator().getId().equals(memberId)) throw new ForbiddenException("Hanya pembuat yang bisa menghapus bid ini.");
		if (!isOpen(m, result(m))) throw new ConflictException("Bid tidak bisa dihapus setelah skor mulai diisi.");
		bidRepository.delete(b);
		return board(eventId, matchId, memberId);
	}

	public Board join(Long eventId, Long matchId, Long bidId, Long memberId) {
		EventMatch m = match(eventId, matchId);
		Member me = member(memberId);
		requireOpen(m, me);
		MatchBid b = bid(matchId, bidId);
		if (b.getCreator().getId().equals(memberId)) throw new ConflictException("Tidak bisa join bid sendiri.");
		if (b.getJoins().stream().anyMatch(j -> j.getMember().getId().equals(memberId))) return board(eventId, matchId, memberId);
		MatchBidJoin j = new MatchBidJoin();
		j.setBid(b);
		j.setMember(me);
		b.getJoins().add(j);
		bidRepository.saveAndFlush(b);
		activity.log(me.getId(), ActivityCategory.EVENT, "Join bid",
				b.getStake() + " dari " + b.getCreator().getFullName() + " · jagokan " + label(m, other(b.getSide())));
		return board(eventId, matchId, memberId);
	}

	public Board leave(Long eventId, Long matchId, Long bidId, Long memberId) {
		EventMatch m = match(eventId, matchId);
		if (!isOpen(m, result(m))) throw new ConflictException("Tidak bisa keluar setelah skor mulai diisi.");
		MatchBid b = bid(matchId, bidId);
		b.getJoins().removeIf(j -> j.getMember().getId().equals(memberId));
		bidRepository.flush();
		return board(eventId, matchId, memberId);
	}

	/** Yang kalah menandai "sudah traktir" (atau membatalkannya); pemenang diberi notifikasi untuk mengonfirmasi. */
	public Board claim(Long joinId, Long memberId) {
		MatchBidJoin j = joinRow(joinId);
		Settlement s = settlement(j);
		if (!s.payer().getId().equals(memberId)) throw new ForbiddenException("Hanya yang mentraktir yang bisa menandai ini.");
		if (MatchBidJoin.PAID.equals(j.getStatus())) throw new ConflictException("Traktiran ini sudah dikonfirmasi lunas.");
		boolean claiming = MatchBidJoin.UNPAID.equals(j.getStatus());
		j.setStatus(claiming ? MatchBidJoin.CLAIMED : MatchBidJoin.UNPAID);
		if (claiming) {
			notificationService.bid(NotificationType.BID_CLAIMED, s.payee(),
					Map.of("bid", j.getBid().getStake(), "nama_lawan", s.payer().getFullName(), "match", matchLabel(j.getBid().getMatch())),
					link(j.getBid().getMatch()));
		}
		return boardFor(j, memberId);
	}

	/** Pemenang menandai traktiran dari satu orang lunas / belum. */
	public Board paid(Long joinId, Long memberId, boolean paid) {
		MatchBidJoin j = joinRow(joinId);
		Settlement s = settlement(j);
		if (!s.payee().getId().equals(memberId)) throw new ForbiddenException("Hanya penerima traktiran yang bisa menandai lunas.");
		boolean wasPaid = MatchBidJoin.PAID.equals(j.getStatus());
		j.setStatus(paid ? MatchBidJoin.PAID : MatchBidJoin.UNPAID);
		j.setPaidAt(paid ? Instant.now() : null);
		if (paid && !wasPaid) {
			notificationService.bid(NotificationType.BID_PAID, s.payer(),
					Map.of("bid", j.getBid().getStake(), "penerima", s.payee().getFullName(), "match", matchLabel(j.getBid().getMatch())),
					link(j.getBid().getMatch()));
		}
		return boardFor(j, memberId);
	}

	// ===== Penyelesaian (dipanggil setelah admin menyimpan hasil pertandingan) =====

	/** Kirim notifikasi menang / kalah / batal bila hasil pertandingan berubah sejak terakhir dinotifikasikan. */
	public void settle(EventMatch m) {
		String result = result(m);
		for (MatchBid b : bidRepository.findByMatch(m.getId())) {
			if (Objects.equals(result, b.getSettledResult())) continue;
			String previous = b.getSettledResult();
			b.setSettledResult(result);
			// Pihak pembayar bisa berubah: status traktiran dimulai ulang
			b.getJoins().forEach(j -> {
				j.setStatus(MatchBidJoin.UNPAID);
				j.setPaidAt(null);
			});
			if (b.getJoins().isEmpty()) continue;
			if (result == null || "X".equals(result)) {
				if (result == null && previous == null) continue;
				String reason = result == null ? "hasil pertandingan dihapus admin" : "walk out";
				List<Member> everyone = new ArrayList<>();
				everyone.add(b.getCreator());
				b.getJoins().forEach(j -> everyone.add(j.getMember()));
				everyone.forEach(p -> notificationService.bid(NotificationType.BID_CANCELLED, p,
						Map.of("bid", b.getStake(), "match", matchLabel(m), "alasan", reason), link(m)));
				continue;
			}
			boolean creatorWon = b.getSide().equals(result);
			String joinerNames = String.join(", ", b.getJoins().stream().map(j -> j.getMember().getFullName()).toList());
			String winnerLabel = label(m, result);
			String loserLabel = label(m, other(result));
			Map<String, String> base = Map.of("bid", b.getStake(), "match", matchLabel(m));
			if (creatorWon) {
				notify(NotificationType.BID_WON, b.getCreator(), base, Map.of("pasangan", winnerLabel, "lawan", joinerNames), m);
				b.getJoins().forEach(j -> notify(NotificationType.BID_LOST, j.getMember(), base,
						Map.of("pasangan_kalah", loserLabel, "penerima", b.getCreator().getFullName()), m));
			} else {
				notify(NotificationType.BID_LOST, b.getCreator(), base, Map.of("pasangan_kalah", loserLabel, "penerima", joinerNames), m);
				b.getJoins().forEach(j -> notify(NotificationType.BID_WON, j.getMember(), base,
						Map.of("pasangan", winnerLabel, "lawan", b.getCreator().getFullName()), m));
			}
		}
	}

	private void notify(NotificationType type, Member to, Map<String, String> base, Map<String, String> extra, EventMatch m) {
		Map<String, String> vars = new java.util.HashMap<>(base);
		vars.putAll(extra);
		notificationService.bid(type, to, vars, link(m));
	}

	// ===== Aturan =====

	/** A / B = pemenang (pertandingan selesai), X = walk out (bid dibatalkan), null = belum selesai / belum ada hasil. */
	public static String result(EventMatch m) {
		if (m.getWalkover() != null) return "X";
		int a = 0;
		int b = 0;
		Integer[][] sets = { { m.getSet1A(), m.getSet1B() }, { m.getSet2A(), m.getSet2B() }, { m.getSet3A(), m.getSet3B() } };
		for (Integer[] s : sets) {
			if (s[0] == null || s[1] == null) continue;
			if (s[0] > s[1]) a++;
			else if (s[1] > s[0]) b++;
		}
		// Baru ada pemenang setelah pertandingan selesai: 2 set (format 3 set) atau 1 set (format 1 set)
		int needed = m.getEvent().getScoreSets() == 1 ? 1 : 2;
		if (a >= needed && a > b) return "A";
		if (b >= needed && b > a) return "B";
		return null;
	}

	/**
	 * Bid terbuka sampai admin mulai mengisi skor (satu set saja sudah diisi) atau menandai walk out.
	 * Member tetap bisa bid selama pertandingan berjalan, asalkan skornya belum diisi.
	 */
	private static boolean isOpen(EventMatch m, String result) {
		if (result != null || m.getWalkover() != null) return false;
		return m.getSet1A() == null && m.getSet1B() == null && m.getSet2A() == null && m.getSet2B() == null
				&& m.getSet3A() == null && m.getSet3B() == null;
	}

	/** Hanya member aktif, dan pemain pertandingan itu tidak boleh ikut. */
	private static String participationProblem(EventMatch m, Member me) {
		if (me.getStatus() != MemberStatus.ACTIVE) return "Hanya member aktif yang bisa ikut Bid.";
		String name = me.getFullName().trim().toLowerCase(Locale.ROOT);
		if (!name.isEmpty() && (contains(m.getTeamA(), name) || contains(m.getTeamB(), name))) {
			return "Kamu bermain di pertandingan ini, jadi tidak bisa ikut Bid.";
		}
		return null;
	}

	private static boolean contains(String team, String name) {
		return team != null && team.toLowerCase(Locale.ROOT).contains(name);
	}

	private void requireOpen(EventMatch m, Member me) {
		if (!club().isBidEnabled()) throw new ForbiddenException("Fitur Bid sedang dimatikan admin.");
		if (!isOpen(m, result(m))) throw new ConflictException("Bid sudah ditutup karena skor pertandingan mulai diisi.");
		String problem = participationProblem(m, me);
		if (problem != null) throw new ForbiddenException(problem);
	}

	private record Settlement(Member payer, Member payee) {
	}

	/** Siapa mentraktir siapa di satu baris join, berdasarkan hasil pertandingan. */
	private static Settlement settlement(MatchBidJoin j) {
		MatchBid b = j.getBid();
		String result = result(b.getMatch());
		if (result == null || "X".equals(result)) throw new ConflictException("Hasil pertandingan belum ada.");
		boolean creatorWon = b.getSide().equals(result);
		return creatorWon ? new Settlement(j.getMember(), b.getCreator()) : new Settlement(b.getCreator(), j.getMember());
	}

	private id.pandawa.backend.dto.BidDtos.Bid view(MatchBid b, EventMatch m, Member me, String result, boolean canAct) {
		boolean mine = b.getCreator().getId().equals(me.getId());
		boolean joined = b.getJoins().stream().anyMatch(j -> j.getMember().getId().equals(me.getId()));
		String outcome = result == null ? (isOpen(m, null) ? "OPEN" : "CLOSED") : "X".equals(result) ? "CANCELLED"
				: b.getSide().equals(result) ? "WON" : "LOST";
		boolean decided = "WON".equals(outcome) || "LOST".equals(outcome);
		boolean creatorWon = "WON".equals(outcome);
		List<Join> joins = b.getJoins().stream().map(j -> {
			boolean iAmJoiner = j.getMember().getId().equals(me.getId());
			boolean iPay = decided && (creatorWon ? iAmJoiner : mine);
			boolean iReceive = decided && (creatorWon ? mine : iAmJoiner);
			return new Join(j.getId(), person(j.getMember()), j.getStatus(), iPay, iReceive);
		}).toList();
		return new id.pandawa.backend.dto.BidDtos.Bid(b.getId(), person(b.getCreator()), b.getStake(), b.getSide(), label(m, b.getSide()),
				label(m, other(b.getSide())), b.getCreatedAt(), outcome, mine, joined, canAct && !mine && !joined, joins);
	}

	private Board boardFor(MatchBidJoin j, Long memberId) {
		EventMatch m = j.getBid().getMatch();
		joinRepository.flush();
		return board(m.getEvent().getId(), m.getId(), memberId);
	}

	private static Person person(Member m) {
		return new Person(m.getId(), m.getFullName(), m.getPhotoUrl());
	}

	private static String other(String side) {
		return "A".equals(side) ? "B" : "A";
	}

	private static String label(EventMatch m, String side) {
		return "A".equals(side) ? m.getTeamA() : m.getTeamB();
	}

	private static String matchLabel(EventMatch m) {
		return m.getTeamA() + " vs " + m.getTeamB();
	}

	private static String link(EventMatch m) {
		return "/event/" + m.getEvent().getId() + "/jadwal/" + m.getId();
	}

	private EventMatch match(Long eventId, Long matchId) {
		return matchRepository.findById(matchId).filter(x -> x.getEvent().getId().equals(eventId))
				.orElseThrow(() -> new ResourceNotFoundException("Pertandingan tidak ditemukan"));
	}

	private MatchBid bid(Long matchId, Long bidId) {
		return bidRepository.findById(bidId).filter(b -> b.getMatch().getId().equals(matchId))
				.orElseThrow(() -> new ResourceNotFoundException("Bid tidak ditemukan"));
	}

	private MatchBidJoin joinRow(Long joinId) {
		return joinRepository.findById(joinId).orElseThrow(() -> new ResourceNotFoundException("Data bid tidak ditemukan"));
	}

	private Member member(Long id) {
		return memberRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
	}

	private ClubInfo club() {
		return clubInfoRepository.findAll().stream().findFirst().orElseThrow(() -> new IllegalStateException("Data info klub belum ada"));
	}
}
