package id.pandawa.backend.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.BidDtos.Board;
import id.pandawa.backend.dto.BidDtos.CreateRequest;
import id.pandawa.backend.dto.BidDtos.PaidRequest;
import id.pandawa.backend.service.BidService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Fitur "Bid" di halaman detail pertandingan event (member aktif). */
@RestController
@RequiredArgsConstructor
public class BidController {

	private final BidService service;

	private static Long me(Jwt jwt) {
		return Long.valueOf(jwt.getSubject());
	}

	@GetMapping("/api/events/{eventId}/matches/{matchId}/bids")
	public Board board(@PathVariable Long eventId, @PathVariable Long matchId, @AuthenticationPrincipal Jwt jwt) {
		return service.board(eventId, matchId, me(jwt));
	}

	@PostMapping("/api/events/{eventId}/matches/{matchId}/bids")
	public Board create(@PathVariable Long eventId, @PathVariable Long matchId, @Valid @RequestBody CreateRequest request,
			@AuthenticationPrincipal Jwt jwt) {
		return service.create(eventId, matchId, me(jwt), request);
	}

	@DeleteMapping("/api/events/{eventId}/matches/{matchId}/bids/{bidId}")
	public Board delete(@PathVariable Long eventId, @PathVariable Long matchId, @PathVariable Long bidId, @AuthenticationPrincipal Jwt jwt) {
		return service.delete(eventId, matchId, bidId, me(jwt));
	}

	@PostMapping("/api/events/{eventId}/matches/{matchId}/bids/{bidId}/join")
	public Board join(@PathVariable Long eventId, @PathVariable Long matchId, @PathVariable Long bidId, @AuthenticationPrincipal Jwt jwt) {
		return service.join(eventId, matchId, bidId, me(jwt));
	}

	@DeleteMapping("/api/events/{eventId}/matches/{matchId}/bids/{bidId}/join")
	public Board leave(@PathVariable Long eventId, @PathVariable Long matchId, @PathVariable Long bidId, @AuthenticationPrincipal Jwt jwt) {
		return service.leave(eventId, matchId, bidId, me(jwt));
	}

	@PostMapping("/api/bids/joins/{joinId}/claim")
	public Board claim(@PathVariable Long joinId, @AuthenticationPrincipal Jwt jwt) {
		return service.claim(joinId, me(jwt));
	}

	@PutMapping("/api/bids/joins/{joinId}/paid")
	public Board paid(@PathVariable Long joinId, @RequestBody PaidRequest request, @AuthenticationPrincipal Jwt jwt) {
		return service.paid(joinId, me(jwt), request.paid());
	}
}
