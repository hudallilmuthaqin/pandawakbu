package id.pandawa.backend.controller.admin;

import id.pandawa.backend.model.SessionCategory;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.service.ActivityLogger;
import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.AttendanceUpdateRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Candidate;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ManualRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ScheduleRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ScheduleResponse;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.MemberRecap;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.QrResponse;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Recap;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionDetail;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionRow;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Settings;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SettingsRequest;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.service.ActorResolver;
import id.pandawa.backend.service.admin.TrainingScheduleService;
import id.pandawa.backend.service.admin.AdminAttendanceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Menu "Absensi" di panel admin. */
@RestController
@RequestMapping("/api/admin/attendance")
@RequiredArgsConstructor
public class AdminAttendanceController {

	private final AdminAttendanceService service;
	private final TrainingScheduleService scheduleService;
	private final ActorResolver actors;

	@GetMapping("/settings")
	public Settings settings() {
		return service.settings();
	}

	@PutMapping("/settings")
	public Settings saveSettings(@Valid @RequestBody SettingsRequest request) {
		return service.saveSettings(request);
	}

	@GetMapping("/sessions")
	public Page<SessionRow> sessions(@PageableDefault(size = 20) Pageable pageable) {
		return service.sessions(pageable);
	}

	@PostMapping("/sessions")
	@ResponseStatus(HttpStatus.CREATED)
	public SessionDetail create(@Valid @RequestBody SessionRequest request, @AuthenticationPrincipal Jwt jwt) {
		return service.create(request, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@GetMapping("/sessions/{id}")
	public SessionDetail detail(@PathVariable Long id) {
		return service.detail(id);
	}

	@PutMapping("/sessions/{id}")
	public SessionDetail update(@PathVariable Long id, @Valid @RequestBody SessionRequest request) {
		return service.update(id, request);
	}

	@DeleteMapping("/sessions/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id) {
		service.delete(id);
	}

	@PostMapping("/sessions/{id}/open")
	public SessionDetail open(@PathVariable Long id) {
		return service.open(id);
	}

	@PostMapping("/sessions/{id}/close")
	public SessionDetail close(@PathVariable Long id) {
		return service.close(id);
	}

	// ===== Jadwal latihan otomatis =====

	@GetMapping("/schedules")
	public List<ScheduleResponse> schedules() {
		return scheduleService.list();
	}

	@PostMapping("/schedules")
	@ResponseStatus(HttpStatus.CREATED)
	public ScheduleResponse createSchedule(@Valid @RequestBody ScheduleRequest request) {
		return scheduleService.create(request);
	}

	@PutMapping("/schedules/{id}")
	public ScheduleResponse updateSchedule(@PathVariable Long id, @Valid @RequestBody ScheduleRequest request) {
		return scheduleService.update(id, request);
	}

	@DeleteMapping("/schedules/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteSchedule(@PathVariable Long id) {
		scheduleService.delete(id);
	}

	/** Akhiri sesi permanen (tidak bisa dibuka lagi). */
	@PostMapping("/sessions/{id}/end")
	public SessionDetail end(@PathVariable Long id) {
		return service.end(id);
	}

	@GetMapping("/sessions/{id}/qr")
	public QrResponse qr(@PathVariable Long id) {
		return service.qr(id);
	}

	@GetMapping("/sessions/{id}/candidates")
	public List<Candidate> candidates(@PathVariable Long id) {
		return service.candidates(id);
	}

	@PostMapping("/sessions/{id}/manual")
	public SessionDetail markManual(@PathVariable Long id, @Valid @RequestBody ManualRequest request, @AuthenticationPrincipal Jwt jwt) {
		return service.markManual(id, request, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@PutMapping("/sessions/{id}/attendances/{attendanceId}")
	public SessionDetail updateAttendance(@PathVariable Long id, @PathVariable Long attendanceId,
			@Valid @RequestBody AttendanceUpdateRequest request, @AuthenticationPrincipal Jwt jwt) {
		return service.updateAttendance(id, attendanceId, request, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@DeleteMapping("/sessions/{id}/attendances/{attendanceId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeAttendance(@PathVariable Long id, @PathVariable Long attendanceId, @AuthenticationPrincipal Jwt jwt) {
		service.removeAttendance(id, attendanceId, actors.admin(Long.valueOf(jwt.getSubject())));
	}

	@GetMapping("/sessions/{id}/export")
	public ResponseEntity<byte[]> exportSession(@PathVariable Long id) {
		return csv(service.sessionCsv(id), service.sessionCsvName(id));
	}

	@GetMapping("/recap")
	public Recap recap(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) MemberCategory category,
			@RequestParam(required = false) SessionCategory jenis) {
		return service.recap(from, to, category, jenis);
	}

	@GetMapping("/recap/members/{memberId}")
	public MemberRecap memberRecap(@PathVariable Long memberId,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) SessionCategory jenis) {
		return service.memberRecap(memberId, from, to, jenis);
	}

	@GetMapping("/recap/export")
	public ResponseEntity<byte[]> exportRecap(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(required = false) MemberCategory category,
			@RequestParam(required = false) SessionCategory jenis) {
		return csv(service.recapCsv(from, to, category, jenis),
				"rekap-" + (jenis == SessionCategory.DRILLING ? "drilling" : "latihan") + "-" + from + "-sd-" + to + ".csv");
	}

	/** CSV dengan BOM agar huruf terbaca benar di Excel. */
	private static ResponseEntity<byte[]> csv(String content, String fileName) {
		return ResponseEntity.ok()
				.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
				.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(fileName).build().toString())
				.body(("﻿" + content).getBytes(StandardCharsets.UTF_8));
	}
}
