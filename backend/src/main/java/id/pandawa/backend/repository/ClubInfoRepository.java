package id.pandawa.backend.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import id.pandawa.backend.model.ClubInfo;

public interface ClubInfoRepository extends JpaRepository<ClubInfo, Short> {
}
