package id.pandawa.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.model.AdminUser;
import id.pandawa.backend.repository.AdminUserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

/**
 * Membuat akun admin pertama saat aplikasi start, hanya kalau belum ada admin sama sekali
 * dan app.admin.password diisi (env ADMIN_PASSWORD). Password tidak pernah ditulis di kode.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminBootstrap implements ApplicationRunner {

	private final AdminUserRepository adminUserRepository;
	private final PasswordEncoder passwordEncoder;

	@Value("${app.admin.username}")
	private String username;

	@Value("${app.admin.password:}")
	private String password;

	@Value("${app.admin.full-name}")
	private String fullName;

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		if (adminUserRepository.count() > 0) return;
		if (password == null || password.isBlank()) {
			log.warn("Belum ada akun admin. Isi env ADMIN_USERNAME & ADMIN_PASSWORD lalu restart untuk membuat admin pertama.");
			return;
		}
		AdminUser admin = new AdminUser();
		admin.setUsername(username.trim().toLowerCase());
		admin.setFullName(fullName);
		admin.setPasswordHash(passwordEncoder.encode(password));
		adminUserRepository.save(admin);
		log.info("Akun admin pertama dibuat dengan username '{}'", admin.getUsername());
	}
}
