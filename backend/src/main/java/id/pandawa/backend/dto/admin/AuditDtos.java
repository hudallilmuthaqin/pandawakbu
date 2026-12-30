package id.pandawa.backend.dto.admin;

import java.time.Instant;
import java.util.List;

import id.pandawa.backend.model.ActivityCategory;
import id.pandawa.backend.model.MemberCategory;
import id.pandawa.backend.model.MemberStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** DTO menu Audit panel admin. */
public final class AuditDtos {

	private AuditDtos() {
	}

	/** unlockedUntil null = gerbang terkunci. */
	public record Status(boolean unlocked, Instant unlockedUntil) {
	}

	public record UnlockRequest(
			@NotBlank(message = "Isi jawaban pertanyaan 1") @Size(max = 100) String answer1,
			@NotBlank(message = "Isi jawaban pertanyaan 2") @Size(max = 100) String answer2) {
	}

	public record ChangeAnswersRequest(
			@NotBlank(message = "Isi jawaban lama pertanyaan 1") @Size(max = 100) String oldAnswer1,
			@NotBlank(message = "Isi jawaban lama pertanyaan 2") @Size(max = 100) String oldAnswer2,
			@NotBlank(message = "Isi jawaban baru pertanyaan 1") @Size(min = 2, max = 100, message = "Jawaban baru 2–100 karakter") String newAnswer1,
			@NotBlank(message = "Isi jawaban baru pertanyaan 2") @Size(min = 2, max = 100, message = "Jawaban baru 2–100 karakter") String newAnswer2) {
	}

	public record MemberRow(Long memberId, String fullName, String memberNumber, String photoUrl, MemberCategory category,
			MemberStatus status, String lastActivity, Instant lastActivityAt) {
	}

	public record Activity(Long id, ActivityCategory category, String title, String detail, boolean failed, String ip, String device,
			Instant createdAt) {
	}

	public record MemberActivities(MemberRow member, int days, List<Activity> activities) {
	}

	public record GateLogRow(String adminName, boolean success, String ip, Instant createdAt) {
	}
}
