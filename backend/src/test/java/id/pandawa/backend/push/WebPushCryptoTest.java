package id.pandawa.backend.push;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.util.Base64;

import org.junit.jupiter.api.Test;

import id.pandawa.backend.exception.FieldValidationException;

class WebPushCryptoTest {

	/** Contoh resmi RFC 8291 Appendix A. */
	@Test
	void encryptMatchesRfc8291Example() throws Exception {
		byte[] plaintext = "When I grow up, I want to be a watermelon".getBytes(StandardCharsets.UTF_8);
		byte[] auth = WebPushCrypto.unb64("BTBZMqHH6r4Tts7J_aSIgg");
		byte[] uaPublic = WebPushCrypto.unb64("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4");
		byte[] asPublic = WebPushCrypto.unb64("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8");
		byte[] asPrivate = WebPushCrypto.unb64("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw");
		byte[] salt = WebPushCrypto.unb64("DGv6ra1nlYgDCS1FRnbzlw");
		KeyPair sender = new KeyPair(WebPushCrypto.publicFromRaw(asPublic), WebPushCrypto.privateFromRaw(asPrivate));

		byte[] body = WebPushCrypto.encrypt(plaintext, uaPublic, auth, salt, sender);

		assertEquals("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
				WebPushCrypto.b64(body));
	}

	@Test
	void rawKeysRoundTripAndVapidJwtVerifies() throws Exception {
		KeyPair pair = WebPushCrypto.generateKeyPair();
		byte[] pub = WebPushCrypto.rawPublic((ECPublicKey) pair.getPublic());
		byte[] priv = WebPushCrypto.rawPrivate((ECPrivateKey) pair.getPrivate());
		assertEquals(65, pub.length);
		assertEquals(32, priv.length);

		String jwt = WebPushCrypto.vapidJwt("https://fcm.googleapis.com", "https://example.test", 2_000_000_000L,
				WebPushCrypto.privateFromRaw(priv));
		String[] parts = jwt.split("\\.");
		assertEquals(3, parts.length);
		Signature verifier = Signature.getInstance("SHA256withECDSAinP1363Format");
		verifier.initVerify(WebPushCrypto.publicFromRaw(pub));
		verifier.update((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
		assertEquals(true, verifier.verify(Base64.getUrlDecoder().decode(parts[2])));
		assertEquals("{\"aud\":\"https://fcm.googleapis.com\",\"exp\":2000000000,\"sub\":\"https://example.test\"}",
				new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8));
	}

	@Test
	void onlyKnownPushServicesAreAccepted() {
		PushService.validateEndpoint("https://fcm.googleapis.com/fcm/send/abc");
		PushService.validateEndpoint("https://web.push.apple.com/QF0x");
		PushService.validateEndpoint("https://updates.push.services.mozilla.com/wpush/v2/x");
		assertThrows(FieldValidationException.class, () -> PushService.validateEndpoint("http://fcm.googleapis.com/x"));
		assertThrows(FieldValidationException.class, () -> PushService.validateEndpoint("https://evil.example.com/googleapis.com"));
		assertThrows(FieldValidationException.class, () -> PushService.validateEndpoint("https://169.254.169.254/latest"));
	}
}
