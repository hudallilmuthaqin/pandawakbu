package id.pandawa.backend.migration;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.flywaydb.core.api.MigrationVersion;

/** Membaca nomor versi migrasi Flyway langsung dari source (dipakai test PP-12). */
final class MigrationNumbering {

	static final Path SQL_PRODUCTION = Path.of("src/main/resources/db/migration");
	static final Path SQL_DEV = Path.of("src/main/resources/db/dev-data");
	static final Path JAVA_PRODUCTION = Path.of("src/main/java/id/pandawa/backend/migration");

	/** V{versi}__{deskripsi}.sql / .java; versi = angka dipisah _ (mis. V2_1 = 2.1). */
	static final Pattern NAME = Pattern.compile("^V(\\d+(?:_\\d+)*)__[A-Za-z0-9_]+\\.(sql|java)$");

	private MigrationNumbering() {
	}

	record Migration(MigrationVersion version, Path file) {
	}

	/** Semua file di folder migrasi; nama yang tidak sesuai pola dikembalikan dengan versi null. */
	static List<Migration> scan(Path dir) {
		if (!Files.isDirectory(dir)) return List.of();
		try (Stream<Path> files = Files.list(dir)) {
			List<Migration> result = new ArrayList<>();
			files.filter(Files::isRegularFile).sorted()
					.forEach(f -> result.add(new Migration(version(f.getFileName().toString()), f)));
			return result;
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** Versi Flyway dari nama file (perbandingan memakai aturan Flyway: V01 = V1, 2.1 != 2.10), null bila nama tidak valid. */
	static MigrationVersion version(String fileName) {
		Matcher m = NAME.matcher(fileName);
		return m.matches() ? MigrationVersion.fromVersion(m.group(1).replace('_', '.')) : null;
	}

	/** Versi migrasi produksi (SQL db/migration + migrasi Java) -> file; urut naik. */
	static TreeMap<MigrationVersion, Path> productionVersions() {
		TreeMap<MigrationVersion, Path> map = new TreeMap<>();
		byVersion(List.of(SQL_PRODUCTION, JAVA_PRODUCTION)).forEach((v, files) -> map.put(v, files.get(0)));
		return map;
	}

	static Map<MigrationVersion, List<Path>> byVersion(List<Path> dirs) {
		Map<MigrationVersion, List<Path>> map = new TreeMap<>();
		for (Path dir : dirs) {
			for (Migration m : scan(dir)) {
				if (m.version() != null) map.computeIfAbsent(m.version(), k -> new ArrayList<>()).add(m.file());
			}
		}
		return map;
	}
}
