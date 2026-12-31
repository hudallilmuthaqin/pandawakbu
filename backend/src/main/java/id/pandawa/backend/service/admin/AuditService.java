package id.pandawa.backend.service.admin;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.admin.AuditDtos.Activity;
import id.pandawa.backend.dto.admin.AuditDtos.ChangeAnswersRequest;
import id.pandawa.backend.dto.admin.AuditDtos.GateLogRow;
import id.pandawa.backend.dto.admin.AuditDtos.MemberActivities;
import id.pandawa.backend.dto.admin.AuditDtos.MemberRow;
import id.pandawa.backend.dto.admin.AuditDtos.Status;
import id.pandawa.backend.dto.admin.AuditDtos.UnlockRequest;
import id.pandawa.backend.exception.FieldValidationException;
import id.pandawa.backend.exception.ForbiddenException;
import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.AuditGateLog;
import id.pandawa.backend.model.AuditSettings;
import id.pandawa.backend.model.Member;
import id.pandawa.backend.repository.AdminUserRepository;
import id.pandawa.backend.repository.AuditGateLogRepository;
import id.pandawa.backend.repository.AuditSettingsRepository;
import id.pandawa.backend.repository.MemberActivityRepository;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.security.AttemptLimiter;
import id.pandawa.backend.security.AttemptLimiter.Rule;
import lombok.RequiredArgsConstructor;

/**
 * Menu Audit: gerbang dua pertanyaan (jawaban disimpan sebagai hash bcrypt), terbuka 30 menit per admin,
 * lalu daftar member & lini masa aktivitasnya. Semua data audit hanya bisa diambil saat gerbang terbuka.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AuditService {

	static final Duration UNLOCK_DURATION = Duration.ofMinutes(30);
	/**
	 * Jawaban salah 5x per admin = ditolak sampai 15 menit sejak salah pertama. Tetap aturan jendela (bukan progresif)
	 * karena hanya bisa dipicu admin yang sudah login dengan 2FA untuk akunnya sendiri. Tersimpan di database (PP-06).
	 */
	static final Rule GATE_RULE = Rule.window("AUDIT_GATE_ADMIN", 5, Duration.ofMinutes(15));

	private final AuditSettingsRepository settingsRepository;
	private final AuditGateLogRepository gateLogRepository;
	private final AdminUserRepository adminUserRepository;
	private final MemberRepository memberRepository;
	private final MemberActivityRepository activityRepository;
	private final PasswordEncoder passwordEncoder;
	private final AttemptLimiter attemptLimiter;
	private final AuditGateRecorder gateRecorder;

	@Transactional(readOnly = true)
	public Status status(Long adminId) {
		Instant until = admin(adminId).getAuditUnlockedUntil();
		boolean open = until != null && until.isAfter(Instant.now());
		return new Status(open, open ? until : null);
	}

	/** Jawaban dicocokkan setelah dinormalisasi; salah 5 kali (per admin) = terkunci 15 menit. */
	public Status unlock(Long adminId, UnlockRequest request, String ip) {
		AdminUser admin = admin(adminId);
		String key = "audit:" + adminId;
		attemptLimiter.check(GATE_RULE, key, "Terlalu banyak jawaban salah.");
		AuditSettings s = settings();
		boolean ok = passwordEncoder.matches(normalize(request.answer1()), s.getAnswer1Hash())
				& passwordEncoder.matches(normalize(request.answer2()), s.getAnswer2Hash());
		gateRecorder.record(admin, ok, ip);
		if (!ok) {
			attemptLimiter.record(GATE_RULE, key);
			throw new ForbiddenException("Jawaban salah.");
		}
		attemptLimiter.reset(GATE_RULE, key);
		admin.setAuditUnlockedUntil(Instant.now().plus(UNLOCK_DURATION));
		return new Status(true, admin.getAuditUnlockedUntil());
	}

	public void lock(Long adminId) {
		admin(adminId).setAuditUnlockedUntil(null);
	}

	@Transactional(readOnly = true)
	public List<MemberRow> members(Long adminId) {
		requireUnlocked(adminId);
		Map<Long, Object[]> latest = new HashMap<>();
		for (Object[] row : activityRepository.latestPerMember()) latest.put(((Number) row[0]).longValue(), row);
		return memberRepository.findAll().stream()
				.map(m -> row(m, latest.get(m.getId())))
				.sorted(Comparator.comparing(MemberRow::lastActivityAt, Comparator.nullsLast(Comparator.reverseOrder()))
						.thenComparing(MemberRow::fullName, String.CASE_INSENSITIVE_ORDER))
				.toList();
	}

	@Transactional(readOnly = true)
	public MemberActivities activities(Long adminId, Long memberId, int days) {
		requireUnlocked(adminId);
		int range = days <= 7 ? 7 : days <= 30 ? 30 : 90;
		Member m = memberRepository.findById(memberId).orElseThrow(() -> new ResourceNotFoundException("Member tidak ditemukan"));
		List<Activity> list = activityRepository
				.findTop500ByMemberIdAndCreatedAtAfterOrderByCreatedAtDescIdDesc(memberId, Instant.now().minus(Duration.ofDays(range)))
				.stream()
				.map(a -> new Activity(a.getId(), a.getCategory(), a.getTitle(), a.getDetail(), a.isFailed(), a.getIp(), a.getDevice(),
						a.getCreatedAt()))
				.toList();
		Object[] last = activityRepository.latestOf(memberId).stream().findFirst()
				.map(r -> new Object[] { memberId, r[0], r[1] }).orElse(null);
		return new MemberActivities(row(m, last), range, list);
	}

	@Transactional(readOnly = true)
	public List<GateLogRow> gateLog(Long adminId) {
		requireUnlocked(adminId);
		return gateLogRepository.findTop20ByOrderByCreatedAtDesc().stream()
				.map(g -> new GateLogRow(g.getAdminName(), g.isSuccess(), g.getIp(), g.getCreatedAt()))
				.toList();
	}

	/** Ganti kedua jawaban; wajib menyebutkan jawaban lama yang benar (ikut dibatasi percobaannya). */
	public void changeAnswers(Long adminId, ChangeAnswersRequest request, String ip) {
		AdminUser admin = admin(adminId);
		String key = "audit:" + adminId;
		attemptLimiter.check(GATE_RULE, key, "Terlalu banyak jawaban salah.");
		AuditSettings s = settings();
		boolean ok = passwordEncoder.matches(normalize(request.oldAnswer1()), s.getAnswer1Hash())
				& passwordEncoder.matches(normalize(request.oldAnswer2()), s.getAnswer2Hash());
		if (!ok) {
			attemptLimiter.record(GATE_RULE, key);
			gateRecorder.record(admin, false, ip);
			throw new FieldValidationException("oldAnswer1", "Jawaban lama salah");
		}
		attemptLimiter.reset(GATE_RULE, key);
		s.setAnswer1Hash(passwordEncoder.encode(normalize(request.newAnswer1())));
		s.setAnswer2Hash(passwordEncoder.encode(normalize(request.newAnswer2())));
		s.setUpdatedAt(Instant.now());
		// Jawaban berubah: semua admin harus menjawab ulang
		adminUserRepository.findAll().forEach(a -> a.setAuditUnlockedUntil(null));
	}

	private void requireUnlocked(Long adminId) {
		if (!status(adminId).unlocked()) throw new ForbiddenException("Menu Audit terkunci. Jawab pertanyaan keamanan dulu.");
	}

	private static MemberRow row(Member m, Object[] latest) {
		return new MemberRow(m.getId(), m.getFullName(), m.getMemberNumber(), m.getPhotoUrl(), m.getCategory(), m.getStatus(),
				latest == null ? null : (String) latest[1], latest == null ? null : toInstant(latest[2]));
	}

	private static Instant toInstant(Object value) {
		if (value instanceof Instant i) return i;
		if (value instanceof java.sql.Timestamp t) return t.toInstant();
		if (value instanceof java.time.OffsetDateTime o) return o.toInstant();
		return null;
	}

	static String normalize(String answer) {
		return answer == null ? "" : answer.trim().toLowerCase(Locale.ROOT);
	}

	private AuditSettings settings() {
		return settingsRepository.findById((short) 1).orElseThrow(() -> new IllegalStateException("Pengaturan audit belum ada"));
	}

	private AdminUser admin(Long adminId) {
		return adminUserRepository.findById(adminId).orElseThrow(() -> new ResourceNotFoundException("Admin tidak ditemukan"));
	}
}
