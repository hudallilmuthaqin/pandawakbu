package id.pandawa.backend.exception;

import lombok.Getter;

/**
 * Absen ditolak. code dipakai frontend untuk memilih tampilan (mis. TOO_FAR menampilkan jarak),
 * distance/radius hanya terisi untuk TOO_FAR.
 */
@Getter
public class CheckInException extends RuntimeException {

	public enum Code {
		SESSION_CLOSED,
		ALREADY_CHECKED_IN,
		LOCATION_NOT_SET,
		LOW_ACCURACY,
		TOO_FAR,
		QR_INVALID,
		QR_EXPIRED,
		/** Kuota drilling untuk jenis kelamin member sudah penuh. */
		QUOTA_FULL,
		/** Drilling berkuota butuh data jenis kelamin di profil. */
		GENDER_REQUIRED
	}

	private final Code code;
	private final Integer distance;
	private final Integer radius;

	public CheckInException(Code code, String message) {
		this(code, message, null, null);
	}

	public CheckInException(Code code, String message, Integer distance, Integer radius) {
		super(message);
		this.code = code;
		this.distance = distance;
		this.radius = radius;
	}
}
