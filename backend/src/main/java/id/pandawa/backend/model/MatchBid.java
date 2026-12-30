package id.pandawa.backend.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Penawaran "Bid" di pertandingan event: pembuat menjagokan satu pasangan dengan taruhan traktiran. */
@Entity
@Table(name = "match_bid")
@Getter
@Setter
@NoArgsConstructor
public class MatchBid {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "match_id", nullable = false)
	private EventMatch match;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "creator_id", nullable = false)
	private Member creator;

	/** Taruhan traktiran, mis. "Nasi Goreng". */
	@Column(nullable = false, length = 60)
	private String stake;

	/** Pasangan yang dijagokan pembuat: "A" atau "B". */
	@Column(nullable = false, length = 1)
	private String side;

	/** Hasil terakhir yang sudah dinotifikasikan: A / B / X (dibatalkan) / null. */
	@Column(name = "settled_result", length = 1)
	private String settledResult;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@OneToMany(mappedBy = "bid", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("createdAt ASC")
	private List<MatchBidJoin> joins = new ArrayList<>();

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
	}
}
