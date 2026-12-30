package id.pandawa.backend.dto;

import java.time.Instant;

import id.pandawa.backend.model.ClubInfo;

/** Halaman "Info" di aplikasi member. logoUrl null = pakai logo bawaan aplikasi. */
public record ClubInfoResponse(String name, String about, String logoUrl, String whatsapp, String phone, String email,
		String instagram, String address, String mapsUrl, Instant updatedAt) {

	public static ClubInfoResponse from(ClubInfo c) {
		return new ClubInfoResponse(c.getName(), c.getAbout(), c.getLogoUrl(), c.getWhatsapp(), c.getPhone(), c.getEmail(),
				c.getInstagram(), c.getAddress(), c.getMapsUrl(), c.getUpdatedAt());
	}
}
