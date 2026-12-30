package id.pandawa.backend.service.training;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.TrainingCategoryRule;
import id.pandawa.backend.model.TrainingGenderRule;
import id.pandawa.backend.model.TrainingMatchType;

/**
 * Pemilih pemain untuk "Isi otomatis" / "Acak 1 ronde". Mencoba kombinasi pemain yang tersedia lalu memilih yang
 * memenuhi aturan gender & kategori dengan biaya terkecil: utamakan yang paling jarang main, hindari pasangan / lawan
 * yang sudah pernah bertemu di sesi ini.
 */
public final class MatchMaker {

	/** Batas kandidat yang dicoba agar perhitungan tetap cepat (C(30,4) ≈ 27 ribu kombinasi). */
	static final int MAX_CANDIDATES = 30;
	private static final int PLAYED_WEIGHT = 1000;
	private static final int REPEAT_WEIGHT = 2500;

	private MatchMaker() {
	}

	/** played = jumlah main di sesi ini; order = urutan prioritas (sudah diacak / diurutkan pemanggil). */
	public record Candidate(Long memberId, Gender gender, MemberCategory category, int played) {
	}

	public record Rules(TrainingGenderRule gender, TrainingCategoryRule category, boolean preferLeast, boolean avoidPartner,
			boolean avoidOpponent) {
	}

	/** Riwayat sesi ini: berapa kali dua member sudah satu tim / saling berhadapan. */
	public record History(Map<String, Integer> partners, Map<String, Integer> opponents) {

		public static String key(Long a, Long b) {
			return a < b ? a + ":" + b : b + ":" + a;
		}

		int partners(Long a, Long b) {
			return partners.getOrDefault(key(a, b), 0);
		}

		int opponents(Long a, Long b) {
			return opponents.getOrDefault(key(a, b), 0);
		}
	}

	public record Result(List<Candidate> teamA, List<Candidate> teamB) {
	}

	/**
	 * @param pool   pemain tersedia, urut prioritas (indeks kecil = lebih diutamakan)
	 * @param fixedA pemain yang sudah dipilih admin di tim A
	 * @param fixedB pemain yang sudah dipilih admin di tim B
	 */
	public static Optional<Result> pick(TrainingMatchType type, List<Candidate> pool, List<Candidate> fixedA, List<Candidate> fixedB,
			Rules rules, History history) {
		int perTeam = type.perTeam();
		int freeA = perTeam - fixedA.size();
		int freeB = perTeam - fixedB.size();
		if (freeA < 0 || freeB < 0) return Optional.empty();
		int need = freeA + freeB;
		if (need == 0) return Optional.of(new Result(fixedA, fixedB));

		List<Candidate> cands = pool.subList(0, Math.min(pool.size(), MAX_CANDIDATES));
		if (cands.size() < need) return Optional.empty();

		Best best = new Best();
		int[] combo = new int[need];
		combinations(cands.size(), need, 0, 0, combo, picked -> {
			List<Candidate> chosen = new ArrayList<>(need);
			int orderCost = 0;
			for (int i : picked) {
				chosen.add(cands.get(i));
				orderCost += i;
			}
			int base = orderCost;
			if (rules.preferLeast()) base += chosen.stream().mapToInt(Candidate::played).sum() * PLAYED_WEIGHT;
			if (base >= best.cost) return;
			// Bagi pemain terpilih ke slot kosong tim A, sisanya ke tim B
			int[] split = new int[freeA];
			final int baseCost = base;
			combinations(need, freeA, 0, 0, split, toA -> {
				List<Candidate> a = new ArrayList<>(fixedA);
				List<Candidate> b = new ArrayList<>(fixedB);
				boolean[] inA = new boolean[need];
				for (int i : toA) inA[i] = true;
				for (int i = 0; i < need; i++) (inA[i] ? a : b).add(chosen.get(i));
				if (!allowed(a, b, rules, type)) return;
				int cost = baseCost + repeatCost(a, b, rules, history);
				if (cost < best.cost) {
					best.cost = cost;
					best.result = new Result(List.copyOf(a), List.copyOf(b));
				}
			});
		});
		return Optional.ofNullable(best.result);
	}

	static boolean allowed(List<Candidate> a, List<Candidate> b, Rules rules, TrainingMatchType type) {
		List<Candidate> all = new ArrayList<>(a);
		all.addAll(b);
		if (rules.category() == TrainingCategoryRule.SAME && !sameValue(all.stream().map(Candidate::category).toList())) return false;
		switch (rules.gender()) {
			case SAME -> {
				if (!sameValue(all.stream().map(Candidate::gender).toList())) return false;
			}
			case MIXED -> {
				// Tunggal campuran = putra lawan putri; ganda campuran = tiap tim satu putra satu putri
				if (type == TrainingMatchType.SINGLES) {
					if (both(a.get(0).gender(), b.get(0).gender())) return false;
				} else if (both(a.get(0).gender(), a.get(1).gender()) || both(b.get(0).gender(), b.get(1).gender())) {
					return false;
				}
			}
			case ANY -> {
			}
		}
		return true;
	}

	/** true bila dua gender sama-sama diketahui dan sama (gender kosong dianggap cocok dengan apa pun). */
	private static boolean both(Gender x, Gender y) {
		return x != null && x == y;
	}

	private static <T> boolean sameValue(List<T> values) {
		T first = null;
		for (T v : values) {
			if (v == null) continue;
			if (first == null) first = v;
			else if (!Objects.equals(first, v)) return false;
		}
		return true;
	}

	private static int repeatCost(List<Candidate> a, List<Candidate> b, Rules rules, History history) {
		int cost = 0;
		if (rules.avoidPartner()) {
			if (a.size() == 2) cost += history.partners(a.get(0).memberId(), a.get(1).memberId()) * REPEAT_WEIGHT;
			if (b.size() == 2) cost += history.partners(b.get(0).memberId(), b.get(1).memberId()) * REPEAT_WEIGHT;
		}
		if (rules.avoidOpponent()) {
			for (Candidate x : a) {
				for (Candidate y : b) cost += history.opponents(x.memberId(), y.memberId()) * REPEAT_WEIGHT;
			}
		}
		return cost;
	}

	private static void combinations(int n, int k, int start, int depth, int[] out, java.util.function.Consumer<int[]> each) {
		if (depth == k) {
			each.accept(out);
			return;
		}
		for (int i = start; i <= n - (k - depth); i++) {
			out[depth] = i;
			combinations(n, k, i + 1, depth + 1, out, each);
		}
	}

	private static final class Best {
		int cost = Integer.MAX_VALUE;
		Result result;
	}
}
