package id.pandawa.backend.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import id.pandawa.backend.dto.ClubInfoResponse;
import id.pandawa.backend.model.ClubInfo;
import id.pandawa.backend.repository.ClubInfoRepository;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClubInfoService {

	private final ClubInfoRepository clubInfoRepository;

	/** Halaman "Info" di aplikasi member. */
	public ClubInfoResponse find() {
		return ClubInfoResponse.from(entity());
	}

	/** Baris tunggal info klub (dibuat oleh migrasi V15). */
	public ClubInfo entity() {
		return clubInfoRepository.findById(ClubInfo.ID).orElseThrow(() -> new IllegalStateException("Data club_info belum ada"));
	}
}
