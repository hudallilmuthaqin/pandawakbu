package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Aturan klasemen sebuah event; event tanpa baris ini memakai nilai bawaan. */
@Entity
@Table(name = "event_standing_rule")
@Getter
@Setter
@NoArgsConstructor
public class EventStandingRule {

	@Id
	@Column(name = "event_id")
	private Long eventId;

	@Column(nullable = false)
	private boolean enabled = true;

	@Column(name = "points_win", nullable = false)
	private int pointsWin = 3;

	@Column(name = "points_loss", nullable = false)
	private int pointsLoss = 0;

	/** Poin untuk yang kalah 1-2 (rubber set). */
	@Column(name = "points_rubber", nullable = false)
	private int pointsRubber = 0;

	@Column(name = "points_walkout", nullable = false)
	private int pointsWalkout = 0;

	/** Urutan penentu bila poin sama, dipisah koma (lihat StandingService.Tiebreaker). */
	@Column(nullable = false, length = 100)
	private String tiebreakers = "SET_DIFF,HEAD_TO_HEAD,POINT_DIFF,WINS";

	/** Jumlah teratas per kategori yang lolos (0 = tidak ditandai). */
	@Column(name = "qualify_count", nullable = false)
	private int qualifyCount = 0;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	@PreUpdate
	void touch() {
		updatedAt = Instant.now();
	}
}
