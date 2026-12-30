package id.pandawa.backend.exception;

import lombok.Getter;

/** Error validasi pada satu field yang hanya bisa dicek di service (mis. konfirmasi password). */
@Getter
public class FieldValidationException extends RuntimeException {

	private final String field;

	public FieldValidationException(String field, String message) {
		super(message);
		this.field = field;
	}
}
