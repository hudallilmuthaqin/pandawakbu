package id.pandawa.backend.security;

import java.time.Duration;

import org.springframework.stereotype.Component;

import id.pandawa.backend.security.AttemptLimiter.Rule;
import lombok.RequiredArgsConstructor;

/**
 * Aturan pembatas login (member & admin) dan registrasi (PP-06), di satu tempat agar mudah ditinjau.
 * <p>
 * Login gagal dibatasi tiga lapis:
 * <ol>
 * <li><b>akun + IP</b> - penundaan progresif mulai gagal ke-5: 30 dtk, 1, 2, 4, 8, maks. 15 mnt. Menghentikan
 * tebak-password dari satu perangkat/jaringan tanpa mengganggu pemilik akun di jaringan lain.</li>
 * <li><b>akun (semua IP)</b> - penundaan progresif ringan mulai gagal ke-10: 5 dtk ... maks. 60 dtk. Memperlambat
 * tebak-password dari banyak IP, tetapi orang lain paling banyak membuat pemilik akun menunggu 1 menit - akun
 * tidak bisa lagi "dikunci" 15 menit oleh orang lain.</li>
 * <li><b>IP</b> - 50 gagal per 15 mnt (sebelumnya 20), cukup longgar untuk banyak member di balik satu IP
 * (CGNAT operator seluler / WiFi gedung).</li>
 * </ol>
 * Registrasi: 20 per IP per jam (sebelumnya 5), agar pendaftaran bersama di satu WiFi klub tetap lancar.
 * <p>
 * IP klien diambil dari {@code request.getRemoteAddr()}, yang sudah diterjemahkan Tomcat (RemoteIpValve,
 * {@code server.forward-headers-strategy=native}) dari header X-Forwarded-For rantai Caddy -> Nginx -> backend.
 */
@Component
@RequiredArgsConstructor
public class LoginThrottle {

	static final Rule MEMBER_ACCOUNT_IP = Rule.progressive("LOGIN_MEMBER_ACCOUNT_IP", 5, Duration.ofHours(1), Duration.ofSeconds(30), Duration.ofMinutes(15));
	static final Rule MEMBER_ACCOUNT = Rule.progressive("LOGIN_MEMBER_ACCOUNT", 10, Duration.ofHours(1), Duration.ofSeconds(5), Duration.ofSeconds(60));
	static final Rule MEMBER_IP = Rule.window("LOGIN_MEMBER_IP", 50, Duration.ofMinutes(15));
	static final Rule ADMIN_ACCOUNT_IP = Rule.progressive("LOGIN_ADMIN_ACCOUNT_IP", 5, Duration.ofHours(1), Duration.ofSeconds(30), Duration.ofMinutes(15));
	static final Rule ADMIN_ACCOUNT = Rule.progressive("LOGIN_ADMIN_ACCOUNT", 10, Duration.ofHours(1), Duration.ofSeconds(5), Duration.ofSeconds(60));
	static final Rule ADMIN_IP = Rule.window("LOGIN_ADMIN_IP", 50, Duration.ofMinutes(15));
	static final Rule REGISTER_IP = Rule.window("REGISTER_IP", 20, Duration.ofHours(1));

	private static final String TOO_MANY_LOGINS = "Terlalu banyak percobaan login yang gagal.";
	private static final String TOO_MANY_REGISTRATIONS = "Terlalu banyak pendaftaran dari jaringan ini.";

	private final AttemptLimiter limiter;

	public enum Area {
		MEMBER(MEMBER_ACCOUNT_IP, MEMBER_ACCOUNT, MEMBER_IP), ADMIN(ADMIN_ACCOUNT_IP, ADMIN_ACCOUNT, ADMIN_IP);

		final Rule accountIp;
		final Rule account;
		final Rule ip;

		Area(Rule accountIp, Rule account, Rule ip) {
			this.accountIp = accountIp;
			this.account = account;
			this.ip = ip;
		}
	}

	/** 429 bila login untuk akun ini dari IP ini sedang ditunda. {@code account} = id akun atau identifier yang diketik. */
	public void checkLogin(Area area, String account, String clientIp) {
		limiter.check(area.ip, clientIp, TOO_MANY_LOGINS);
		limiter.check(area.accountIp, account + "|" + clientIp, TOO_MANY_LOGINS);
		limiter.check(area.account, account, TOO_MANY_LOGINS);
	}

	public void loginFailed(Area area, String account, String clientIp) {
		limiter.record(area.ip, clientIp);
		limiter.record(area.accountIp, account + "|" + clientIp);
		limiter.record(area.account, account);
	}

	public void loginSucceeded(Area area, String account, String clientIp) {
		limiter.reset(area.accountIp, account + "|" + clientIp);
		limiter.reset(area.account, account);
	}

	/** Dihitung sebelum cek email, agar pengecekan "email sudah terdaftar" juga ikut dibatasi. */
	public void registrationAttempt(String clientIp) {
		limiter.check(REGISTER_IP, clientIp, TOO_MANY_REGISTRATIONS);
		limiter.record(REGISTER_IP, clientIp);
	}
}
