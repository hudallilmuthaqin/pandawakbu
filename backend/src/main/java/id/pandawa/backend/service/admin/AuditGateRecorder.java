package id.pandawa.backend.service.admin;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.model.AuditGateLog;
import id.pandawa.backend.repository.AuditGateLogRepository;
import lombok.RequiredArgsConstructor;

/** Catat percobaan membuka gerbang Audit di transaksi sendiri, agar percobaan yang gagal tetap tersimpan. */
@Component
@RequiredArgsConstructor
public class AuditGateRecorder {

	private final AuditGateLogRepository repository;

	@Transactional(propagation = Propagation.REQUIRES_NEW)
	public void record(AdminUser admin, boolean success, String ip) {
		AuditGateLog log = new AuditGateLog();
		log.setAdminId(admin.getId());
		log.setAdminName(admin.getFullName());
		log.setSuccess(success);
		log.setIp(ip == null || ip.length() <= 64 ? ip : ip.substring(0, 64));
		repository.save(log);
	}
}
