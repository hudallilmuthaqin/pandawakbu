package id.pandawa.backend.controller;

import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.EventRegistrationRequest;
import id.pandawa.backend.dto.EventResponse;
import id.pandawa.backend.dto.MatchDayResponse;
import id.pandawa.backend.dto.MatchResponse;
import id.pandawa.backend.dto.StandingDtos;
import id.pandawa.backend.dto.ParticipantResponse;
import id.pandawa.backend.service.EventRegistrationService;
import id.pandawa.backend.service.EventService;
import id.pandawa.backend.service.MatchService;
import id.pandawa.backend.service.StandingService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/events")
@RequiredArgsConstructor
public class EventController {

	private final EventService eventService;
	private final EventRegistrationService registrationService;
	private final MatchService matchService;
	private final StandingService standingService;

	/** Halaman "Event": when=UPCOMING (akan datang) atau PAST (selesai). */
	@GetMapping
	public Page<EventResponse> list(
			@RequestParam(defaultValue = "UPCOMING") EventService.When when,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "10") @Min(1) @Max(50) int size,
			@AuthenticationPrincipal Jwt jwt) {
		return eventService.findPage(when, memberId(jwt), page, size);
	}

	/** Carousel "Event Terdekat" di beranda. */
	@GetMapping("/upcoming")
	public List<EventResponse> upcoming(
			@RequestParam(defaultValue = "6") @Min(value = 1, message = "limit minimal 1") @Max(value = 20, message = "limit maksimal 20") int limit,
			@AuthenticationPrincipal Jwt jwt) {
		return eventService.findUpcoming(limit, memberId(jwt));
	}

	/** Halaman "Detail Event". */
	@GetMapping("/{id}")
	public EventResponse detail(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		return eventService.findById(id, memberId(jwt));
	}

	/** Daftar peserta di Detail Event. */
	@GetMapping("/{id}/registrations")
	public List<ParticipantResponse> participants(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		return registrationService.findParticipants(id, memberId(jwt));
	}

	/** Form "Pendaftaran Event". */
	@PostMapping("/{id}/registrations")
	@ResponseStatus(HttpStatus.CREATED)
	public ParticipantResponse register(@PathVariable Long id, @Valid @RequestBody EventRegistrationRequest request,
			@AuthenticationPrincipal Jwt jwt) {
		return registrationService.register(id, memberId(jwt), request);
	}

	/** Halaman "Jadwal Pertandingan" event. */
	@GetMapping("/{id}/matches")
	public List<MatchResponse> matches(@PathVariable Long id) {
		return matchService.schedule(id);
	}

	/** Klasemen liga (kosong bila dimatikan admin). */
	@GetMapping("/{id}/standings")
	public StandingDtos.Standings standings(@PathVariable Long id) {
		return standingService.standings(id);
	}

	/** Gambar jadwal per tanggal pertandingan. */
	@GetMapping("/{id}/match-days")
	public List<MatchDayResponse> matchDays(@PathVariable Long id) {
		return matchService.days(id);
	}

	/** Halaman "Detail Pertandingan". */
	@GetMapping("/{id}/matches/{matchId}")
	public MatchResponse match(@PathVariable Long id, @PathVariable Long matchId) {
		return matchService.detail(id, matchId);
	}

	/** Batalkan pendaftaran milik sendiri. */
	@DeleteMapping("/{id}/registrations/{registrationId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void cancel(@PathVariable Long id, @PathVariable Long registrationId, @AuthenticationPrincipal Jwt jwt) {
		registrationService.cancel(id, registrationId, memberId(jwt));
	}

	private static Long memberId(Jwt jwt) {
		return Long.valueOf(jwt.getSubject());
	}
}
