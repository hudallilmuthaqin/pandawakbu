package id.pandawa.backend.service;

/** Pelaku perubahan sesi / match: admin dari panel admin, atau member berstatus pengurus dari aplikasi member. */
public record Actor(String name, boolean pengurus, Long memberId) {

	public static Actor admin(String name) {
		return new Actor(name, false, null);
	}

	public static Actor pengurus(String name, Long memberId) {
		return new Actor(name, true, memberId);
	}
}
