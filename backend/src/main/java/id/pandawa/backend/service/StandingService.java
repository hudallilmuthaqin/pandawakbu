package id.pandawa.backend.service;

import id.pandawa.backend.model.CompetitionCategories;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.StandingDtos.Division;
import id.pandawa.backend.dto.StandingDtos.Pending;
import id.pandawa.backend.dto.StandingDtos.Row;
import id.pandawa.backend.dto.StandingDtos.Rules;
import id.pandawa.backend.dto.StandingDtos.Standings;
import id.pandawa.backend.dto.StandingDtos.TeamMatch;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.EventMatch;
import id.pandawa.backend.model.EventStandingRule;
import id.pandawa.backend.repository.EventMatchRepository;
import id.pandawa.backend.repository.EventRepository;
import id.pandawa.backend.repository.EventStandingRuleRepository;
import lombok.RequiredArgsConstructor;

/**
 * Klasemen liga dihitung dari skor pertandingan event, per divisi (isian "Liga / Grup").
 * Pemenang = menang set lebih banyak; match tanpa skor / seri belum dihitung. Walk out: lawan menang 2-0.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StandingService {

	/** Penentu urutan bila poin sama. */
	public enum Tiebreaker {
		SET_DIFF, HEAD_TO_HEAD, POINT_DIFF, WINS
	}

	private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm");

	private final EventRepository eventRepository;
	private final EventMatchRepository matchRepository;
	private final EventStandingRuleRepository ruleRepository;

	public Rules rules(Long eventId) {
		findEvent(eventId);
		return toRules(ruleRepository.findById(eventId).orElseGet(() -> defaults(eventId)));
	}

	@Transactional
	public Rules saveRules(Long eventId, Rules rules) {
		findEvent(eventId);
		List<String> order = validTiebreakers(rules.tiebreakers());
		EventStandingRule rule = ruleRepository.findById(eventId).orElseGet(() -> defaults(eventId));
		rule.setEnabled(rules.enabled());
		rule.setPointsWin(rules.pointsWin());
		rule.setPointsLoss(rules.pointsLoss());
		rule.setPointsRubber(rules.pointsRubber());
		rule.setPointsWalkout(rules.pointsWalkout());
		rule.setTiebreakers(String.join(",", order));
		rule.setQualifyCount(rules.qualifyCount());
		return toRules(ruleRepository.save(rule));
	}

	/** Klasemen dengan aturan tersimpan (aplikasi member). Saat dimatikan admin, divisi dikosongkan. */
	public Standings standings(Long eventId) {
		Rules rules = rules(eventId);
		if (!rules.enabled()) {
			return new Standings(rules, 0, 0, List.of());
		}
		return compute(eventId, rules);
	}

	/** Pratinjau admin dengan aturan yang belum disimpan. */
	public Standings preview(Long eventId, Rules rules) {
		findEvent(eventId);
		return compute(eventId, new Rules(rules.enabled(), rules.pointsWin(), rules.pointsLoss(), rules.pointsRubber(),
				rules.pointsWalkout(), validTiebreakers(rules.tiebreakers()), rules.qualifyCount()));
	}

	private Standings compute(Long eventId, Rules rules) {
		List<EventMatch> matches = matchRepository.findSchedule(eventId);
		Map<String, List<EventMatch>> byDivision = new LinkedHashMap<>();
		for (EventMatch m : matches) {
			byDivision.computeIfAbsent(m.groupLabel(), k -> new ArrayList<>()).add(m);
		}
		int counted = 0;
		List<Division> divisions = new ArrayList<>();
		for (Map.Entry<String, List<EventMatch>> e : byDivision.entrySet()) {
			Table table = new Table(rules);
			List<Pending> pending = new ArrayList<>();
			for (EventMatch m : e.getValue()) {
				if (table.add(m)) {
					counted++;
				} else {
					pending.add(new Pending(m.getId(), m.getMatchDate(), TIME.format(m.getStartTime()), m.getTeamA(), m.getTeamB()));
				}
			}
			EventMatch first = e.getValue().get(0);
			divisions.add(new Division(e.getKey(), first.getCategory(), first.getDivision().trim(), table.rows(), pending));
		}
		// Urut kategori baku (Ganda Putra, ..., Tunggal Putri), lalu nama liga; tanpa kategori paling akhir
		divisions.sort(Comparator.comparingInt((Division d) -> d.category() == null ? Integer.MAX_VALUE
				: Math.max(0, CompetitionCategories.ALL.indexOf(d.category())))
				.thenComparing(Division::name, String.CASE_INSENSITIVE_ORDER));
		return new Standings(rules, matches.size(), counted, divisions);
	}

	/** Satu tabel klasemen (satu divisi). */
	private static final class Table {
		private final Rules rules;
		private final Map<String, Team> teams = new LinkedHashMap<>();
		/** Kemenangan saat saling bertemu: "pemenang|kalah" -> jumlah. */
		private final Map<String, Integer> headToHead = new HashMap<>();

		Table(Rules rules) {
			this.rules = rules;
		}

		/** true bila match masuk hitungan. */
		boolean add(EventMatch m) {
			int setsA = 0;
			int setsB = 0;
			int ptsA = 0;
			int ptsB = 0;
			List<String> scores = new ArrayList<>();
			Integer[][] sets = { { m.getSet1A(), m.getSet1B() }, { m.getSet2A(), m.getSet2B() }, { m.getSet3A(), m.getSet3B() } };
			String wo = m.getWalkover();
			if (wo != null) {
				// Walk out: menang 2-0 (format 3 set) atau 1-0 (format 1 set)
				int woSets = m.getEvent().getScoreSets() == 1 ? 1 : 2;
				setsA = "A".equals(wo) ? 0 : woSets;
				setsB = "A".equals(wo) ? woSets : 0;
			} else {
				for (Integer[] s : sets) {
					if (s[0] == null || s[1] == null) continue;
					ptsA += s[0];
					ptsB += s[1];
					scores.add(s[0] + "-" + s[1]);
					if (s[0] > s[1]) setsA++;
					else if (s[1] > s[0]) setsB++;
				}
				if (setsA == setsB) return false;
			}
			Team a = team(m.getTeamA());
			Team b = team(m.getTeamB());
			boolean aWon = setsA > setsB;
			String scoreA = wo != null ? "WO" : String.join(", ", scores);
			String scoreB = wo != null ? "WO" : String.join(", ", scores.stream().map(Table::flip).toList());
			a.record(m, b.label, aWon, setsA, setsB, ptsA, ptsB, scoreA, wo != null);
			b.record(m, a.label, !aWon, setsB, setsA, ptsB, ptsA, scoreB, wo != null);
			Team winner = aWon ? a : b;
			Team loser = aWon ? b : a;
			headToHead.merge(winner.key + "|" + loser.key, 1, Integer::sum);
			winner.points += rules.pointsWin();
			if (wo != null) {
				loser.points += rules.pointsWalkout();
			} else if (Math.min(setsA, setsB) >= 1) {
				loser.points += rules.pointsRubber(); // kalah 1-2
			} else {
				loser.points += rules.pointsLoss();
			}
			return true;
		}

		private static String flip(String score) {
			String[] p = score.split("-");
			return p[1] + "-" + p[0];
		}

		/** Pasangan dikenali dari nama pemainnya tanpa melihat urutan: "Rini – Nur" = "Nur – Rini". */
		private Team team(String raw) {
			List<String> players = Arrays.stream(raw.split("\\s[–-]\\s|\\s*/\\s*")).map(String::trim).filter(s -> !s.isEmpty()).toList();
			String key = players.stream().map(p -> p.toLowerCase(Locale.ROOT)).sorted().reduce((x, y) -> x + "|" + y)
					.orElse(raw.toLowerCase(Locale.ROOT));
			return teams.computeIfAbsent(key, k -> new Team(k, players));
		}

		List<Row> rows() {
			List<Team> list = new ArrayList<>(teams.values());
			Comparator<Team> order = Comparator.comparingInt((Team t) -> -t.points);
			for (String tb : rules.tiebreakers()) {
				order = switch (Tiebreaker.valueOf(tb)) {
					case SET_DIFF -> order.thenComparingInt(t -> -(t.setsWon - t.setsLost));
					case POINT_DIFF -> order.thenComparingInt(t -> -(t.pointsFor - t.pointsAgainst));
					case WINS -> order.thenComparingInt(t -> -t.won);
					case HEAD_TO_HEAD -> order.thenComparing((x, y) -> Integer.compare(
							headToHead.getOrDefault(y.key + "|" + x.key, 0), headToHead.getOrDefault(x.key + "|" + y.key, 0)));
				};
			}
			list.sort(order.thenComparing(t -> t.label, String.CASE_INSENSITIVE_ORDER));
			List<Row> rows = new ArrayList<>();
			for (int i = 0; i < list.size(); i++) {
				Team t = list.get(i);
				rows.add(new Row(i + 1, t.label, t.players, t.played, t.won, t.lost, t.setsWon, t.setsLost, t.pointsFor,
						t.pointsAgainst, t.points, i < rules.qualifyCount(), t.matches));
			}
			return rows;
		}
	}

	private static final class Team {
		final String key;
		final List<String> players;
		final String label;
		int played;
		int won;
		int lost;
		int setsWon;
		int setsLost;
		int pointsFor;
		int pointsAgainst;
		int points;
		final List<TeamMatch> matches = new ArrayList<>();

		Team(String key, List<String> players) {
			this.key = key;
			this.players = players;
			this.label = String.join(" / ", players);
		}

		void record(EventMatch m, String opponent, boolean win, int sw, int sl, int pf, int pa, String score, boolean walkover) {
			played++;
			if (win) won++;
			else lost++;
			setsWon += sw;
			setsLost += sl;
			pointsFor += pf;
			pointsAgainst += pa;
			matches.add(new TeamMatch(m.getId(), m.getMatchDate(), opponent, win, walkover, score));
		}
	}

	private static List<String> validTiebreakers(List<String> raw) {
		List<String> order = new ArrayList<>();
		for (String s : raw == null ? List.<String>of() : raw) {
			try {
				String name = Tiebreaker.valueOf(s).name();
				if (!order.contains(name)) order.add(name);
			} catch (IllegalArgumentException | NullPointerException e) {
				throw new FieldValidationException("tiebreakers", "Penentu urutan tidak dikenal: " + s);
			}
		}
		return order;
	}

	private static EventStandingRule defaults(Long eventId) {
		EventStandingRule rule = new EventStandingRule();
		rule.setEventId(eventId);
		return rule;
	}

	private static Rules toRules(EventStandingRule r) {
		List<String> order = r.getTiebreakers().isBlank() ? List.of() : List.of(r.getTiebreakers().split(","));
		return new Rules(r.isEnabled(), r.getPointsWin(), r.getPointsLoss(), r.getPointsRubber(), r.getPointsWalkout(), order,
				r.getQualifyCount());
	}

	private void findEvent(Long id) {
		if (!eventRepository.existsById(id)) {
			throw new ResourceNotFoundException("Event tidak ditemukan");
		}
	}
}
