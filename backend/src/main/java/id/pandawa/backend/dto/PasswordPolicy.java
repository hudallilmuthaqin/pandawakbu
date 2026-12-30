package id.pandawa.backend.dto;

/**
 * Aturan password baru. Admin: minimal 10 karakter; member: minimal 8 karakter.
 * Keduanya harus berisi huruf dan angka, maksimal 72 karakter (batas bcrypt).
 */
public final class PasswordPolicy {

	public static final String PATTERN = "^(?=.*[A-Za-z])(?=.*[0-9]).{10,72}$";
	public static final String MESSAGE = "Password minimal 10 karakter dan harus berisi huruf serta angka";

	public static final String MEMBER_PATTERN = "^(?=.*[A-Za-z])(?=.*[0-9]).{8,72}$";
	public static final String MEMBER_MESSAGE = "Password minimal 8 karakter dan harus berisi huruf serta angka";

	private PasswordPolicy() {
	}
}
