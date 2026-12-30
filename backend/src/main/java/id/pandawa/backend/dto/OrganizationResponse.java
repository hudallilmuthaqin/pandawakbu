package id.pandawa.backend.dto;

import java.util.List;

/**
 * Bagan struktur organisasi: rows[0] = baris paling atas, tiap baris berisi jabatan dari kiri ke kanan.
 */
public record OrganizationResponse(String period, List<List<Position>> rows) {

	/**
	 * @param holders nama pengurus (dipertahankan untuk aplikasi versi lama)
	 * @param people  nama + foto pengurus, urutan sama dengan holders
	 */
	public record Position(Long id, String title, List<String> holders, List<Person> people) {
	}

	public record Person(String name, String photoUrl) {
	}
}
