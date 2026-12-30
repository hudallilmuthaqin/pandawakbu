package id.pandawa.backend.dto;

import java.time.LocalDate;

import id.pandawa.backend.model.EventMatchDay;

/** Gambar jadwal satu tanggal pertandingan event. */
public record MatchDayResponse(LocalDate matchDate, String imageUrl) {

	public static MatchDayResponse from(EventMatchDay day) {
		return new MatchDayResponse(day.getMatchDate(), day.getImageUrl());
	}
}
