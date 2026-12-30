package id.pandawa.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
// Notifikasi otomatis "event dimulai" (EventStartNotifier)
@EnableScheduling
public class PandawaBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(PandawaBackendApplication.class, args);
	}

}
