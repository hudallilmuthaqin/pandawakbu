package id.pandawa.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

// Profil dev: database Docker berisi migrasi data contoh (db/dev-data) yang harus dikenali Flyway.
// Kunci JWT & kunci enkripsi khusus test; password DB diambil dari env DB_PASSWORD (sama dengan file .env).
@SpringBootTest(properties = { "app.jwt.secret=kunci-khusus-test-bukan-untuk-produksi-0123456789",
		"app.crypto.data-key=MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=" })
@ActiveProfiles("dev")
class PandawaBackendApplicationTests {

	@Test
	void contextLoads() {
	}

}
