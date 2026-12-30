package id.pandawa.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.PushVapidKey;

public interface PushVapidKeyRepository extends JpaRepository<PushVapidKey, Short> {
}
