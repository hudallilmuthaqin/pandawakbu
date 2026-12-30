package id.pandawa.backend.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.security.oauth2.jwt.Jwt;

import id.pandawa.backend.dto.AttendanceDtos.CheckInRequest;
import id.pandawa.backend.exception.CheckInException;
import id.pandawa.backend.exception.CheckInException.Code;
import id.pandawa.backend.service.AttendanceService;
import id.pandawa.backend.service.training.TrainingMatchService;

@ExtendWith(OutputCaptureExtension.class)
class AttendanceControllerCheckInTest {

	private final AttendanceService service = mock(AttendanceService.class);
	private final AttendanceController controller = new AttendanceController(service, mock(TrainingMatchService.class));
	private final Jwt jwt = new Jwt("t", Instant.now(), Instant.now().plusSeconds(60), Map.of("alg", "none"), Map.of("sub", "42"));

	@Test
	void rejectedCheckInIsLoggedWithReasonAndRethrown(CapturedOutput output) {
		CheckInException tooFar = new CheckInException(Code.TOO_FAR, "Terlalu jauh", 85, 50);
		when(service.checkIn(eq(42L), eq(7L), any())).thenThrow(tooFar);

		assertThatThrownBy(() -> controller.checkIn(7L, new CheckInRequest(-6.1234567, 106.7654321, 12.4, null), jwt)).isSameAs(tooFar);

		assertThat(output).contains("Absen ditolak: member=42 sesi=7 alasan=TOO_FAR jarak=85 m radius=50 m akurasi=12 m via=tombol");
		// Koordinat lokasi member tidak ikut dicatat
		assertThat(output).doesNotContain("6.1234567").doesNotContain("106.7654321");
	}

	@Test
	void qrFailureWithoutDistanceLogsDashes(CapturedOutput output) {
		when(service.checkIn(eq(42L), eq(7L), any())).thenThrow(new CheckInException(Code.QR_EXPIRED, "QR kedaluwarsa"));

		assertThatThrownBy(() -> controller.checkIn(7L, new CheckInRequest(-6.1, 106.7, null, "abc.def"), jwt))
				.isInstanceOf(CheckInException.class);

		assertThat(output).contains("alasan=QR_EXPIRED jarak=- radius=- akurasi=- via=QR");
	}
}
