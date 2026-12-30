package id.pandawa.backend.model;

/** Tunggal (1 lawan 1) atau ganda (2 lawan 2). */
public enum TrainingMatchType {
	SINGLES,
	DOUBLES;

	public int perTeam() {
		return this == SINGLES ? 1 : 2;
	}
}
