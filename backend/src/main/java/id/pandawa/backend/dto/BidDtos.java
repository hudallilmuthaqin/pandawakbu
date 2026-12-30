package id.pandawa.backend.dto;

import java.time.Instant;
import java.util.List;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** DTO fitur "Bid" (tantangan traktiran) di pertandingan event. */
public final class BidDtos {

	private BidDtos() {
	}

	public record Person(Long memberId, String fullName, String photoUrl) {
	}

	/**
	 * status traktiran: UNPAID / CLAIMED / PAID. iPay = saya yang harus mentraktir di baris ini,
	 * iReceive = saya yang menerima (pemenang, bisa menandai lunas).
	 */
	public record Join(Long id, Person member, String status, boolean iPay, boolean iReceive) {
	}

	/**
	 * outcome dari sisi pembuat: OPEN (bisa join), CLOSED (match sudah mulai, menunggu hasil), WON, LOST, CANCELLED.
	 */
	public record Bid(Long id, Person creator, String stake, String side, String sideLabel, String opponentLabel, Instant createdAt,
			String outcome, boolean mine, boolean joinedByMe, boolean canJoin, List<Join> joins) {
	}

	/** reason = kenapa saya tidak bisa membuka / join (null = bisa). */
	public record Board(boolean enabled, boolean open, String reason, String teamA, String teamB, String winner, List<Bid> bids) {
	}

	public record CreateRequest(
			@NotBlank(message = "Isi bid, mis. Nasi Goreng") @Size(max = 60, message = "Bid maksimal 60 karakter") String stake,
			@NotBlank(message = "Pilih pasangan yang dijagokan") @Pattern(regexp = "[AB]", message = "Pilih pasangan A atau B") String side) {
	}

	public record PaidRequest(boolean paid) {
	}
}
