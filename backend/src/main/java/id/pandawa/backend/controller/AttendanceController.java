package id.pandawa.backend.controller;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.AttendanceDtos.CheckInRequest;
import id.pandawa.backend.dto.AttendanceDtos.CheckInResult;
import id.pandawa.backend.dto.AttendanceDtos.Overview;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchHistory;
import id.pandawa.backend.exception.CheckInException;
import id.pandawa.backend.service.AttendanceService;
import id.pandawa.backend.service.training.TrainingMatchService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/** Halaman "Absensi" member (hanya member aktif). */
@Slf4j
@RestController
@RequestMapping("/api/attendance")
@RequiredArgsConstructor
public class AttendanceController {

	private final AttendanceService attendanceService;
	private final TrainingMatchService trainingMatchService;

	@GetMapping
	public Overview overview(@AuthenticationPrincipal Jwt jwt) {
		return attendanceService.overview(Long.valueOf(jwt.getSubject()));
	}

	/** Riwayat match latihan milik member yang login. */
	@GetMapping("/matches")
	public MatchHistory matches(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to, @AuthenticationPrincipal Jwt jwt) {
		return trainingMatchService.history(Long.valueOf(jwt.getSubject()), from, to);
	}

	/** Daftar drilling berkuota (sebelum jam buka sesi). */
	@PostMapping("/sessions/{id}/registration")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void register(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		attendanceService.register(Long.valueOf(jwt.getSubject()), id);
	}

	/** Batal daftar drilling (sebelum jam buka sesi). */
	@DeleteMapping("/sessions/{id}/registration")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void unregister(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		attendanceService.unregister(Long.valueOf(jwt.getSubject()), id);
	}

	@PostMapping("/sessions/{id}/check-in")
	public CheckInResult checkIn(@PathVariable Long id, @Valid @RequestBody CheckInRequest request, @AuthenticationPrincipal Jwt jwt) {
		Long memberId = Long.valueOf(jwt.getSubject());
		try {
			return attendanceService.checkIn(memberId, id, request);
		} catch (CheckInException e) {
			// Catat alasan absen gagal untuk diagnosa (tanpa koordinat lokasi member)
			log.info("Absen ditolak: member={} sesi={} alasan={} jarak={} radius={} akurasi={} via={}", memberId, id, e.getCode(),
					e.getDistance() == null ? "-" : e.getDistance() + " m", e.getRadius() == null ? "-" : e.getRadius() + " m",
					request.accuracy() == null ? "-" : Math.round(request.accuracy()) + " m",
					request.qrToken() == null || request.qrToken().isBlank() ? "tombol" : "QR");
			throw e;
		}
	}
}
