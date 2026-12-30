package id.pandawa.backend.dto;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import id.pandawa.backend.model.Terms;
import id.pandawa.backend.model.TermsKind;

/** Isi pop-up Syarat & Ketentuan; poin-poin dipecah per baris. */
public record TermsResponse(TermsKind kind, String subtitle, String intro, List<String> items, String agreeText, Instant updatedAt) {

	public static TermsResponse from(Terms t) {
		List<String> items = Arrays.stream(t.getItems().split("\\R")).map(String::trim).filter(s -> !s.isEmpty()).toList();
		return new TermsResponse(t.getKind(), t.getSubtitle(), t.getIntro(), items, t.getAgreeText(), t.getUpdatedAt());
	}
}
