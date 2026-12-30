package id.pandawa.backend.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import id.pandawa.backend.exception.FieldValidationException;

/**
 * Menyimpan gambar unggahan (foto member, gambar event & informasi, logo sponsor & klub) di app.upload.dir/{folder}.
 * Jenis file dicek dari isi file (magic bytes), bukan dari nama/Content-Type kiriman browser.
 * URL publiknya /api/files/{folder}/{uuid}.{ext}, disajikan oleh FileController.
 */
@Service
public class ImageStorageService {

	public enum Folder {
		MEMBERS("members"),
		EVENTS("events"),
		NEWS("news"),
		SPONSORS("sponsors"),
		CLUB("club"),
		ORG("org");

		public final String path;

		Folder(String path) {
			this.path = path;
		}

		public static Optional<Folder> fromPath(String path) {
			return Arrays.stream(values()).filter(f -> f.path.equals(path)).findFirst();
		}
	}

	public static final String PUBLIC_PREFIX = "/api/files/";
	private static final long MAX_BYTES = 5L * 1024 * 1024;
	private static final Pattern SAFE_NAME = Pattern.compile("^[0-9a-f-]{36}\\.(jpg|png|webp)$");

	private final Map<Folder, Path> dirs = new EnumMap<>(Folder.class);

	public ImageStorageService(@Value("${app.upload.dir}") String uploadDir) throws IOException {
		for (Folder folder : Folder.values()) {
			Path dir = Path.of(uploadDir, folder.path).toAbsolutePath().normalize();
			Files.createDirectories(dir);
			dirs.put(folder, dir);
		}
	}

	/** Foto profile member (wajib ada). */
	public String storeMemberPhoto(MultipartFile photo) {
		if (photo == null || photo.isEmpty()) {
			throw new FieldValidationException("photo", "Foto profile wajib diunggah");
		}
		return store(photo, Folder.MEMBERS, "photo");
	}

	/**
	 * Simpan gambar dan kembalikan URL publiknya.
	 *
	 * @param field nama field form untuk pesan error validasi
	 */
	public String store(MultipartFile file, Folder folder, String field) {
		if (file == null || file.isEmpty()) {
			throw new FieldValidationException(field, "Gambar wajib diunggah");
		}
		if (file.getSize() > MAX_BYTES) {
			throw new FieldValidationException(field, "Ukuran gambar maksimal 5 MB");
		}
		try {
			byte[] bytes = file.getBytes();
			String ext = detectExtension(bytes)
					.orElseThrow(() -> new FieldValidationException(field, "Gambar harus berformat JPG, PNG, atau WEBP"));
			String name = UUID.randomUUID() + "." + ext;
			Files.write(dirs.get(folder).resolve(name), bytes);
			return PUBLIC_PREFIX + folder.path + "/" + name;
		} catch (IOException e) {
			throw new IllegalStateException("Gagal menyimpan gambar", e);
		}
	}

	/** Hapus gambar unggahan. URL lain (mis. gambar bawaan /images/...) diabaikan. */
	public void delete(String publicUrl) {
		if (publicUrl == null || !publicUrl.startsWith(PUBLIC_PREFIX)) return;
		String[] parts = publicUrl.substring(PUBLIC_PREFIX.length()).split("/", 2);
		if (parts.length != 2) return;
		Folder.fromPath(parts[0]).flatMap(folder -> resolve(folder, parts[1])).ifPresent(path -> {
			try {
				Files.deleteIfExists(path);
			} catch (IOException ignored) {
				// file yatim tidak mengganggu aplikasi
			}
		});
	}

	/** Path file untuk nama yang aman; kosong kalau nama tidak valid atau file tidak ada. */
	public Optional<Path> resolve(Folder folder, String filename) {
		if (!SAFE_NAME.matcher(filename).matches()) return Optional.empty();
		Path dir = dirs.get(folder);
		Path path = dir.resolve(filename).normalize();
		return path.startsWith(dir) && Files.isRegularFile(path) ? Optional.of(path) : Optional.empty();
	}

	public static String contentType(String filename) {
		if (filename.endsWith(".png")) return "image/png";
		if (filename.endsWith(".webp")) return "image/webp";
		return "image/jpeg";
	}

	private static Optional<String> detectExtension(byte[] b) {
		if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return Optional.of("jpg");
		if (b.length > 8 && Arrays.equals(Arrays.copyOf(b, 8),
				new byte[] { (byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n' })) return Optional.of("png");
		if (b.length > 12 && new String(b, 0, 4).equals("RIFF") && new String(b, 8, 4).equals("WEBP")) return Optional.of("webp");
		return Optional.empty();
	}
}
