package id.pandawa.backend.controller.admin;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Map;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.TrainingMatchDtos.Board;
import id.pandawa.backend.dto.TrainingMatchDtos.CourtsRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchSettings;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchSettingsRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.RestRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.ResultRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.RoundResult;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleMemberRow;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleRecap;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.SuggestRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.Suggestion;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.service.ActorResolver;
import id.pandawa.backend.service.training.TrainingMatchService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Match latihan di menu "Absensi" panel admin. */
@RestController
@RequestMapping("/api/admin/attendance")
@RequiredArgsConstructor
public class AdminTrainingMatchController {

	private static final Map<MemberCategory, String> CATEGORY_LABELS = Map.of(
			MemberCategory.ATLET, "Anggota", MemberCategory.PELATIH, "Pelatih", MemberCategory.PENGURUS, "Pengurus");

	private final TrainingMatchService service;
	private final ActorResolver actors;

	@GetMapping("/match-settings")
	public MatchSettings settings() {
		return service.settings();
	}

	@PutMapping("/match-settings")
	public MatchSettings saveSettings(@Valid @RequestBody MatchSettingsRequest request) {
		return service.saveSettings(request);
	}

	@GetMapping("/sessions/{id}/matches")
	public Board board(@PathVariable Long id) {
		return service.board(id);
	}

	@PutMapping("/sessions/{id}/courts")
	public Board courts(@PathVariable Long id, @Valid @RequestBody CourtsRequest request) {
		return service.setCourts(id, request.courts());
	}

	@PutMapping("/sessions/{id}/players/{memberId}/rest")
	public Board rest(@PathVariable Long id, @PathVariable Long memberId, @RequestBody RestRequest request) {
		return service.setResting(id, memberId, request.resting());
	}

	@PostMapping("/sessions/{id}/matches")
	public Board create(@PathVariable Long id, @Valid @RequestBody MatchRequest request, @AuthenticationPrincipal Jwt jwt) {
		return service.create(id, request, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@PostMapping("/sessions/{id}/matches/suggest")
	public Suggestion suggest(@PathVariable Long id, @Valid @RequestBody SuggestRequest request) {
		return service.suggest(id, request);
	}

	@PostMapping("/sessions/{id}/matches/round")
	public RoundResult round(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		return service.round(id, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@PutMapping("/sessions/{id}/matches/{matchId}")
	public Board update(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody MatchRequest request) {
		return service.update(id, matchId, request);
	}

	@PostMapping("/sessions/{id}/matches/{matchId}/start")
	public Board start(@PathVariable Long id, @PathVariable Long matchId) {
		return service.start(id, matchId);
	}

	@PutMapping("/sessions/{id}/matches/{matchId}/shuttles")
	public Board shuttles(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody ShuttleRequest request) {
		return service.setShuttles(id, matchId, request.shuttles());
	}

	@PutMapping("/sessions/{id}/matches/{matchId}/result")
	public Board result(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody ResultRequest request) {
		return service.finish(id, matchId, request);
	}

	@DeleteMapping("/sessions/{id}/matches/{matchId}")
	public Board delete(@PathVariable Long id, @PathVariable Long matchId) {
		return service.delete(id, matchId);
	}

	@GetMapping("/shuttle-recap")
	public ShuttleRecap shuttleRecap(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) MemberCategory category) {
		return service.shuttleRecap(from, to, category);
	}

	@GetMapping("/shuttle-recap/export")
	public ResponseEntity<byte[]> exportShuttleRecap(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) MemberCategory category) {
		ShuttleRecap recap = service.shuttleRecap(from, to, category);
		StringBuilder csv = new StringBuilder("No,Nama,No. Member,Kategori,Jumlah Match,Hadir,Kok Match,Kok Absensi,Total Kok\n");
		int no = 1;
		for (ShuttleMemberRow r : recap.rows()) {
			csv.append(no++).append(',')
					.append(cell(r.fullName())).append(',')
					.append(cell(r.memberNumber())).append(',')
					.append(cell(r.category() == null ? null : CATEGORY_LABELS.get(r.category()))).append(',')
					.append(r.matches()).append(',')
					.append(r.sessions()).append(',')
					.append(r.matchShuttles()).append(',')
					.append(r.attendanceShuttles()).append(',')
					.append(r.shuttles()).append('\n');
		}
		csv.append('\n').append("Total kok terpakai,").append(recap.shuttlesUsed()).append('\n')
				.append("Kok dari match,").append(recap.matchShuttles()).append('\n')
				.append("Kok dari absensi,").append(recap.attendanceShuttles()).append('\n')
				.append("Total match,").append(recap.matches()).append('\n');
		return ResponseEntity.ok()
				.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.attachment().filename("rekap-kok-" + from + "-sd-" + to + ".csv").build().toString())
				.body(("﻿" + csv).getBytes(StandardCharsets.UTF_8));
	}

	private static String cell(String value) {
		if (value == null) return "";
		String v = value.matches("(?s)^[=+\\-@\t\r].*") ? "'" + value : value;
		return '"' + v.replace("\"", "\"\"") + '"';
	}
}
