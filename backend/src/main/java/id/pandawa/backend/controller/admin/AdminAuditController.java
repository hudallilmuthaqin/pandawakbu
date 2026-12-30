package id.pandawa.backend.controller.admin;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import id.pandawa.backend.dto.admin.AuditDtos.ChangeAnswersRequest;
import id.pandawa.backend.dto.admin.AuditDtos.GateLogRow;
import id.pandawa.backend.dto.admin.AuditDtos.MemberActivities;
import id.pandawa.backend.dto.admin.AuditDtos.MemberRow;
import id.pandawa.backend.dto.admin.AuditDtos.Status;
import id.pandawa.backend.dto.admin.AuditDtos.UnlockRequest;
import id.pandawa.backend.service.admin.AuditService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/** Menu "Audit" panel admin (terkunci dua pertanyaan keamanan). */
@RestController
@RequestMapping("/api/admin/audit")
@RequiredArgsConstructor
public class AdminAuditController {

	private final AuditService service;

	private static Long adminId(Jwt jwt) {
		return Long.valueOf(jwt.getSubject());
	}

	@GetMapping("/status")
	public Status status(@AuthenticationPrincipal Jwt jwt) {
		return service.status(adminId(jwt));
	}

	@PostMapping("/unlock")
	public Status unlock(@Valid @RequestBody UnlockRequest request, @AuthenticationPrincipal Jwt jwt, HttpServletRequest http) {
		return service.unlock(adminId(jwt), request, http.getRemoteAddr());
	}

	@PostMapping("/lock")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void lock(@AuthenticationPrincipal Jwt jwt) {
		service.lock(adminId(jwt));
	}

	@GetMapping("/members")
	public List<MemberRow> members(@AuthenticationPrincipal Jwt jwt) {
		return service.members(adminId(jwt));
	}

	@GetMapping("/members/{memberId}/activities")
	public MemberActivities activities(@PathVariable Long memberId, @RequestParam(defaultValue = "7") int days,
			@AuthenticationPrincipal Jwt jwt) {
		return service.activities(adminId(jwt), memberId, days);
	}

	@GetMapping("/gate-log")
	public List<GateLogRow> gateLog(@AuthenticationPrincipal Jwt jwt) {
		return service.gateLog(adminId(jwt));
	}

	@PutMapping("/answers")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void changeAnswers(@Valid @RequestBody ChangeAnswersRequest request, @AuthenticationPrincipal Jwt jwt, HttpServletRequest http) {
		service.changeAnswers(adminId(jwt), request, http.getRemoteAddr());
	}
}
