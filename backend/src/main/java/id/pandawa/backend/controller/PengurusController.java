package id.pandawa.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.PengurusDtos.Overview;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.dto.PengurusDtos.SessionRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.Board;
import id.pandawa.backend.dto.TrainingMatchDtos.CourtsRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.MatchRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.RestRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.ResultRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.RoundResult;
import id.pandawa.backend.dto.TrainingMatchDtos.ShuttleRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.SuggestRequest;
import id.pandawa.backend.dto.TrainingMatchDtos.Suggestion;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.AttendanceUpdateRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.Candidate;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.ManualRequest;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.QrResponse;
import id.pandawa.backend.dto.admin.AdminAttendanceDtos.SessionDetail;
import id.pandawa.backend.service.Actor;
import id.pandawa.backend.service.ActorResolver;
import id.pandawa.backend.service.admin.AdminAttendanceService;
import id.pandawa.backend.service.pengurus.PengurusService;
import id.pandawa.backend.service.training.TrainingMatchService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/**
 * Menu "Match" di aplikasi member, khusus member aktif berkategori pengurus.
 * Path sengaja sama dengan /api/admin/attendance agar tampilan admin bisa dipakai ulang;
 * setiap aksi pada sesi dibatasi ke sesi hari ini. Hapus sesi & pengaturan lokasi tetap hanya di panel admin.
 */
@RestController
@RequestMapping("/api/pengurus/attendance")
@RequiredArgsConstructor
public class PengurusController {

	private final ActorResolver actors;
	private final PengurusService pengurus;
	private final AdminAttendanceService attendance;
	private final TrainingMatchService matches;

	private Actor me(Jwt jwt) {
		return actors.pengurus(Long.valueOf(jwt.getSubject()));
	}

	/** Pastikan pengurus & sesi hari ini; kembalikan pelakunya. */
	private Actor guard(Jwt jwt, Long sessionId) {
		Actor by = me(jwt);
		pengurus.requireToday(sessionId);
		return by;
	}

	private static String playerName(Board b, Long memberId) {
		return b.players().stream().filter(p -> p.memberId().equals(memberId)).map(p -> p.fullName()).findFirst().orElse(null);
	}

	@GetMapping("/sessions")
	public Overview sessions(@AuthenticationPrincipal Jwt jwt) {
		me(jwt);
		return pengurus.overview();
	}

	@PostMapping("/sessions")
	@ResponseStatus(HttpStatus.CREATED)
	public SessionDetail create(@Valid @RequestBody SessionRequest request, @AuthenticationPrincipal Jwt jwt) {
		return pengurus.create(request, me(jwt));
	}

	@GetMapping("/sessions/{id}")
	public SessionDetail detail(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		guard(jwt, id);
		return attendance.detail(id);
	}

	@PostMapping("/sessions/{id}/open")
	public SessionDetail open(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		SessionDetail d = attendance.open(id);
		pengurus.logAction(by, id, "Membuka sesi", null);
		return d;
	}

	@PostMapping("/sessions/{id}/close")
	public SessionDetail close(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		SessionDetail d = attendance.close(id);
		pengurus.logAction(by, id, "Menutup sesi", null);
		return d;
	}

	/** Akhiri sesi permanen (tidak bisa dibuka lagi). */
	@PostMapping("/sessions/{id}/end")
	public SessionDetail end(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		SessionDetail d = attendance.end(id);
		pengurus.logAction(by, id, "Mengakhiri sesi", null);
		return d;
	}

	@GetMapping("/sessions/{id}/qr")
	public QrResponse qr(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		guard(jwt, id);
		return attendance.qr(id);
	}

	@GetMapping("/sessions/{id}/candidates")
	public List<Candidate> candidates(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		guard(jwt, id);
		return attendance.candidates(id);
	}

	@PostMapping("/sessions/{id}/manual")
	public SessionDetail markManual(@PathVariable Long id, @Valid @RequestBody ManualRequest request, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		SessionDetail d = attendance.markManual(id, request, by);
		pengurus.logAction(by, id, "Menandai hadir manual", request.memberIds().size() + " member · alasan " + request.reason());
		return d;
	}

	@PutMapping("/sessions/{id}/attendances/{attendanceId}")
	public SessionDetail updateAttendance(@PathVariable Long id, @PathVariable Long attendanceId,
			@Valid @RequestBody AttendanceUpdateRequest request, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		SessionDetail d = attendance.updateAttendance(id, attendanceId, request, by);
		String who = d.attendees().stream().filter(a -> a.id().equals(attendanceId)).map(a -> a.fullName()).findFirst().orElse("member");
		pengurus.logAction(by, id, "Mengubah detail absensi " + who, request.shuttles() + " kok tambahan");
		return d;
	}

	/** Batal absen: member tercatat tidak hadir di sesi ini. */
	@DeleteMapping("/sessions/{id}/attendances/{attendanceId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeAttendance(@PathVariable Long id, @PathVariable Long attendanceId, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		String who = attendance.detail(id).attendees().stream().filter(a -> a.id().equals(attendanceId)).map(a -> a.fullName())
				.findFirst().orElse("member");
		attendance.removeAttendance(id, attendanceId, by);
		pengurus.logAction(by, id, "Membatalkan absen " + who, null);
	}

	// ===== Match latihan =====

	@GetMapping("/sessions/{id}/matches")
	public Board board(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		guard(jwt, id);
		return matches.board(id);
	}

	@PutMapping("/sessions/{id}/courts")
	public Board courts(@PathVariable Long id, @Valid @RequestBody CourtsRequest request, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		if (matches.settings().courtsLocked()) throw new ForbiddenException("Jumlah lapangan dikunci admin (read-only untuk pengurus).");
		Board b = matches.setCourts(id, request.courts());
		pengurus.logAction(by, id, "Mengubah jumlah lapangan", request.courts() + " lapangan");
		return b;
	}

	@PutMapping("/sessions/{id}/players/{memberId}/rest")
	public Board rest(@PathVariable Long id, @PathVariable Long memberId, @RequestBody RestRequest request, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.setResting(id, memberId, request.resting());
		pengurus.logAction(by, id, request.resting() ? "Mengistirahatkan pemain" : "Pemain ikut main lagi", playerName(b, memberId));
		return b;
	}

	@PostMapping("/sessions/{id}/matches")
	public Board create(@PathVariable Long id, @Valid @RequestBody MatchRequest request, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.create(id, request, by);
		pengurus.logAction(by, id, "Membuat match", "lapangan " + request.court());
		return b;
	}

	@PostMapping("/sessions/{id}/matches/suggest")
	public Suggestion suggest(@PathVariable Long id, @Valid @RequestBody SuggestRequest request, @AuthenticationPrincipal Jwt jwt) {
		guard(jwt, id);
		return matches.suggest(id, request);
	}

	@PostMapping("/sessions/{id}/matches/round")
	public RoundResult round(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		RoundResult r = matches.round(id, by);
		pengurus.logAction(by, id, "Acak 1 ronde", r.created() + " match dibuat");
		return r;
	}

	@PutMapping("/sessions/{id}/matches/{matchId}")
	public Board update(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody MatchRequest request,
			@AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.update(id, matchId, request);
		pengurus.logAction(by, id, "Mengubah match", "lapangan " + request.court());
		return b;
	}

	@PostMapping("/sessions/{id}/matches/{matchId}/start")
	public Board start(@PathVariable Long id, @PathVariable Long matchId, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.start(id, matchId);
		pengurus.logAction(by, id, "Memulai match", null);
		return b;
	}

	@PutMapping("/sessions/{id}/matches/{matchId}/shuttles")
	public Board shuttles(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody ShuttleRequest request,
			@AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.setShuttles(id, matchId, request.shuttles());
		pengurus.logAction(by, id, "Mengubah kok match", request.shuttles() + " kok");
		return b;
	}

	@PutMapping("/sessions/{id}/matches/{matchId}/result")
	public Board result(@PathVariable Long id, @PathVariable Long matchId, @Valid @RequestBody ResultRequest request,
			@AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.finish(id, matchId, request);
		pengurus.logAction(by, id, "Mengisi hasil match",
				(request.scoreA() == null ? "tanpa skor" : request.scoreA() + "–" + request.scoreB()) + " · " + request.shuttles() + " kok");
		return b;
	}

	@DeleteMapping("/sessions/{id}/matches/{matchId}")
	public Board delete(@PathVariable Long id, @PathVariable Long matchId, @AuthenticationPrincipal Jwt jwt) {
		Actor by = guard(jwt, id);
		Board b = matches.delete(id, matchId);
		pengurus.logAction(by, id, "Menghapus match", null);
		return b;
	}
}
