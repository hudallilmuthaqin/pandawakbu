package id.pandawa.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.model.PushSubscription;

public interface PushSubscriptionRepository extends JpaRepository<PushSubscription, Long> {

	Optional<PushSubscription> findByEndpoint(String endpoint);

	List<PushSubscription> findByMemberIdIn(Collection<Long> memberIds);

	List<PushSubscription> findByMemberId(Long memberId);

	@Transactional
	@Modifying
	@Query("delete from PushSubscription s where s.endpoint = :endpoint and s.memberId = :memberId")
	int deleteByEndpointAndMemberId(@Param("endpoint") String endpoint, @Param("memberId") Long memberId);

	@Transactional
	@Modifying
	@Query("delete from PushSubscription s where s.id = :id")
	void deleteQuietly(@Param("id") Long id);

	@Transactional
	@Modifying
	@Query("update PushSubscription s set s.lastSuccessAt = current_timestamp where s.id = :id")
	void markSuccess(@Param("id") Long id);
}
