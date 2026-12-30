package id.pandawa.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.BatchSize;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Satu match latihan di sesi absensi; pemainnya member yang hadir di sesi tersebut. */
@Entity
@Table(name = "training_match")
@Getter
@Setter
@NoArgsConstructor
public class TrainingMatch {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "session_id", nullable = false)
	private AttendanceSession session;

	@Column(nullable = false)
	private int court;

	@Enumerated(EnumType.STRING)
	@Column(name = "match_type", nullable = false, length = 10)
	private TrainingMatchType type;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private TrainingMatchStatus status;

	@Column(name = "score_a")
	private Integer scoreA;

	@Column(name = "score_b")
	private Integer scoreB;

	/** Jumlah kok yang dipakai; dihitung penuh untuk setiap pemain match ini. */
	@Column(nullable = false)
	private int shuttles;

	@Column(name = "started_at")
	private Instant startedAt;

	@Column(name = "finished_at")
	private Instant finishedAt;

	/** Nama yang membuat match; null = data lama (dianggap admin). */
	@Column(name = "created_by", length = 150)
	private String createdBy;

	/** true = dibuat member berstatus pengurus dari aplikasi member. */
	@Column(name = "created_by_pengurus", nullable = false)
	private boolean createdByPengurus;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@ElementCollection(fetch = FetchType.LAZY)
	@CollectionTable(name = "training_match_player", joinColumns = @JoinColumn(name = "match_id"))
	@BatchSize(size = 100)
	private List<Player> players = new ArrayList<>();

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}

	/** Pemain di satu slot: tim "A" / "B", slot 1 / 2. */
	@Embeddable
	@Getter
	@Setter
	@NoArgsConstructor
	@AllArgsConstructor
	public static class Player {

		@Column(name = "member_id", nullable = false)
		private Long memberId;

		@Column(nullable = false, length = 1)
		@JdbcTypeCode(SqlTypes.CHAR)
		private String team;

		@Column(nullable = false)
		private short slot;
	}

	public boolean involves(Long memberId) {
		return players.stream().anyMatch(p -> p.getMemberId().equals(memberId));
	}

	public List<Long> team(String team) {
		return players.stream().filter(p -> p.getTeam().equals(team))
				.sorted((a, b) -> Short.compare(a.getSlot(), b.getSlot()))
				.map(Player::getMemberId).toList();
	}

	public String teamOf(Long memberId) {
		return players.stream().filter(p -> p.getMemberId().equals(memberId)).map(Player::getTeam).findFirst().orElse(null);
	}

	/** "A" / "B" pemenang; null bila skor tidak diisi atau seri. */
	public String winner() {
		if (scoreA == null || scoreB == null || scoreA.equals(scoreB)) return null;
		return scoreA > scoreB ? "A" : "B";
	}
}
