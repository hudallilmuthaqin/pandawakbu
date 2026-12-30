package id.pandawa.backend.controller;

import java.nio.file.Path;
import java.time.Duration;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

import id.pandawa.backend.exception.ResourceNotFoundException;
import id.pandawa.backend.repository.MemberRepository;
import id.pandawa.backend.security.TokenService;
import id.pandawa.backend.service.ImageStorageService;
import lombok.RequiredArgsConstructor;

/**
 * Menyajikan gambar unggahan (foto member, event, informasi, sponsor) untuk member & admin yang sudah login.
 * Member yang belum disetujui (PENDING) hanya boleh membuka foto profilnya sendiri dari folder foto member.
 */
@RestController
@RequestMapping("/api/files")
@RequiredArgsConstructor
public class FileController {

	private final ImageStorageService imageStorage;
	private final MemberRepository memberRepository;

	@GetMapping("/{folder}/{filename}")
	public ResponseEntity<Resource> file(@PathVariable String folder, @PathVariable String filename,
			JwtAuthenticationToken auth) {
		if (isPending(auth) && ImageStorageService.Folder.fromPath(folder).orElse(null) == ImageStorageService.Folder.MEMBERS
				&& !isOwnPhoto(auth, folder, filename)) {
			throw new ResourceNotFoundException("Gambar tidak ditemukan");
		}
		Path path = ImageStorageService.Folder.fromPath(folder)
				.flatMap(f -> imageStorage.resolve(f, filename))
				.orElseThrow(() -> new ResourceNotFoundException("Gambar tidak ditemukan"));
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(ImageStorageService.contentType(filename)))
				// Nama file acak & tidak pernah ditimpa (gambar baru = nama baru), jadi aman di-cache lama di HP
				.cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
				.header("X-Content-Type-Options", "nosniff")
				.body(new FileSystemResource(path));
	}

	/** auth null = pengunjung tanpa login (hanya bisa sampai sini untuk gambar event/informasi). */
	private static boolean isPending(JwtAuthenticationToken auth) {
		return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_" + TokenService.ROLE_PENDING));
	}

	private boolean isOwnPhoto(JwtAuthenticationToken auth, String folder, String filename) {
		String url = "/api/files/" + folder + "/" + filename;
		return memberRepository.findById(Long.valueOf(auth.getToken().getSubject()))
				.map(m -> url.equals(m.getPhotoUrl()))
				.orElse(false);
	}
}
