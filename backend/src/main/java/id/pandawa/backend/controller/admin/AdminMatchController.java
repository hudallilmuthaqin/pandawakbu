package id.pandawa.backend.controller.admin;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.dto.MatchDayResponse;
import id.pandawa.backend.dto.MatchResponse;
import id.pandawa.backend.dto.StandingDtos;
import id.pandawa.backend.dto.admin.MatchRequest;
import id.pandawa.backend.service.MatchService;
import id.pandawa.backend.service.StandingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Kelola jadwal pertandingan sebuah event. */
@RestController
@RequestMapping("/api/admin/events/{eventId}/matches")
@RequiredArgsConstructor
public class AdminMatchController {

	private final MatchService matchService;
	private final StandingService standingService;

	@GetMapping
	public List<MatchResponse> list(@PathVariable Long eventId) {
		return matchService.schedule(eventId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public MatchResponse create(@PathVariable Long eventId, @Valid @RequestBody MatchRequest request) {
		return matchService.create(eventId, request);
	}

	@PutMapping("/{matchId}")
	public MatchResponse update(@PathVariable Long eventId, @PathVariable Long matchId, @Valid @RequestBody MatchRequest request) {
		return matchService.update(eventId, matchId, request);
	}

	@GetMapping("/standings/rules")
	public StandingDtos.Rules standingRules(@PathVariable Long eventId) {
		return standingService.rules(eventId);
	}

	@PutMapping("/standings/rules")
	public StandingDtos.Rules saveStandingRules(@PathVariable Long eventId, @Valid @RequestBody StandingDtos.Rules rules) {
		return standingService.saveRules(eventId, rules);
	}

	/** Klasemen dengan aturan yang belum disimpan (pratinjau di form aturan). */
	@PostMapping("/standings/preview")
	public StandingDtos.Standings previewStandings(@PathVariable Long eventId, @Valid @RequestBody StandingDtos.Rules rules) {
		return standingService.preview(eventId, rules);
	}

	@GetMapping("/days")
	public List<MatchDayResponse> days(@PathVariable Long eventId) {
		return matchService.days(eventId);
	}

	/** Upload / ganti gambar jadwal untuk satu tanggal. */
	@PutMapping(value = "/days/{date}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	public MatchDayResponse setDayImage(@PathVariable Long eventId, @PathVariable LocalDate date,
			@RequestPart(value = "image", required = false) MultipartFile image) {
		return matchService.setDayImage(eventId, date, image);
	}

	@DeleteMapping("/days/{date}/image")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteDayImage(@PathVariable Long eventId, @PathVariable LocalDate date) {
		matchService.deleteDayImage(eventId, date);
	}

	@DeleteMapping("/{matchId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long eventId, @PathVariable Long matchId) {
		matchService.delete(eventId, matchId);
	}
}
