package id.pandawa.backend.service.training;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.model.Gender;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.TrainingCategoryRule;
import id.pandawa.backend.model.TrainingGenderRule;
import id.pandawa.backend.model.TrainingMatchType;
import id.pandawa.backend.service.training.MatchMaker.Candidate;
import id.pandawa.backend.service.training.MatchMaker.History;
import id.pandawa.backend.service.training.MatchMaker.Rules;

class MatchMakerTest {

	private static final Gender L = Gender.LAKI_LAKI;
	private static final Gender P = Gender.PEREMPUAN;
	private static final History NONE = new History(Map.of(), Map.of());

	private static Candidate c(long id, Gender g, int played) {
		return new Candidate(id, g, MemberCategory.ATLET, played);
	}

	private static Rules rules(TrainingGenderRule g, boolean preferLeast, boolean avoidPartner) {
		return new Rules(g, TrainingCategoryRule.ANY, preferLeast, avoidPartner, false);
	}

	private static Set<Long> ids(MatchMaker.Result r) {
		return Stream.concat(r.teamA().stream(), r.teamB().stream()).map(Candidate::memberId).collect(Collectors.toSet());
	}

	@Test
	void prefersPlayersWhoPlayedLeast() {
		List<Candidate> pool = List.of(c(1, L, 3), c(2, L, 0), c(3, L, 2), c(4, L, 0), c(5, L, 0), c(6, L, 0));
		var r = MatchMaker.pick(TrainingMatchType.DOUBLES, pool, List.of(), List.of(), rules(TrainingGenderRule.ANY, true, false), NONE).orElseThrow();
		assertEquals(Set.of(2L, 4L, 5L, 6L), ids(r));
	}

	@Test
	void mixedDoublesPutsOneManOneWomanPerTeam() {
		List<Candidate> pool = List.of(c(1, L, 0), c(2, L, 0), c(3, P, 0), c(4, P, 0), c(5, L, 0));
		var r = MatchMaker.pick(TrainingMatchType.DOUBLES, pool, List.of(), List.of(), rules(TrainingGenderRule.MIXED, true, false), NONE).orElseThrow();
		assertNotEquals(r.teamA().get(0).gender(), r.teamA().get(1).gender());
		assertNotEquals(r.teamB().get(0).gender(), r.teamB().get(1).gender());
	}

	@Test
	void sameGenderNeedsEnoughPlayers() {
		List<Candidate> pool = List.of(c(1, L, 0), c(2, L, 0), c(3, L, 0), c(4, P, 0));
		assertTrue(MatchMaker.pick(TrainingMatchType.DOUBLES, pool, List.of(), List.of(), rules(TrainingGenderRule.SAME, true, false), NONE).isEmpty());
	}

	@Test
	void avoidsRepeatedPartners() {
		List<Candidate> pool = List.of(c(1, L, 0), c(2, L, 0), c(3, L, 0), c(4, L, 0));
		History h = new History(Map.of(History.key(1L, 2L), 1, History.key(3L, 4L), 1), Map.of());
		var r = MatchMaker.pick(TrainingMatchType.DOUBLES, pool, List.of(), List.of(), rules(TrainingGenderRule.ANY, true, true), h).orElseThrow();
		Set<Long> a = r.teamA().stream().map(Candidate::memberId).collect(Collectors.toSet());
		assertTrue(!a.equals(Set.of(1L, 2L)) && !a.equals(Set.of(3L, 4L)));
	}

	@Test
	void keepsPlayersFixedByAdmin() {
		List<Candidate> pool = List.of(c(2, L, 0), c(3, L, 0), c(4, L, 0));
		var r = MatchMaker.pick(TrainingMatchType.DOUBLES, pool, List.of(c(1, L, 5)), List.of(), rules(TrainingGenderRule.ANY, true, false), NONE).orElseThrow();
		assertEquals(1L, r.teamA().get(0).memberId());
		assertEquals(4, ids(r).size());
	}
}
