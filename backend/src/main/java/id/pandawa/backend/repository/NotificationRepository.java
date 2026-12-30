package id.pandawa.backend.repository;

import java.time.Instant;
import java.util.Collection;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import id.pandawa.backend.model.Notification;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

	Page<Notification> findByMemberIdOrderByCreatedAtDescIdDesc(Long memberId, Pageable pageable);

	long countByMemberIdAndReadAtIsNull(Long memberId);

	Optional<Notification> findByIdAndMemberId(Long id, Long memberId);

	@Modifying
	@Query("update Notification n set n.readAt = :now where n.memberId = :memberId and n.readAt is null")
	int markAllRead(@Param("memberId") Long memberId, @Param("now") Instant now);

	/** Member yang sudah menerima notifikasi otomatis dengan penanda ini (agar tidak terkirim dua kali). */
	@Query("select n.memberId from Notification n where n.dedupeKey = :key and n.memberId in :memberIds")
	Set<Long> findRecipientsWithKey(@Param("key") String key, @Param("memberIds") Collection<Long> memberIds);
}
