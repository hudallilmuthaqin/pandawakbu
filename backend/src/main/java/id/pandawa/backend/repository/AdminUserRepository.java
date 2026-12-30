package id.pandawa.backend.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.AdminUser;

public interface AdminUserRepository extends JpaRepository<AdminUser, Long> {

	Optional<AdminUser> findByUsernameIgnoreCase(String username);
}
