package id.pandawa.backend.model;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "sponsor")
@Getter
@Setter
@NoArgsConstructor
public class Sponsor {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 100)
	private String name;

	@Column(name = "logo_url", nullable = false, length = 500)
	private String logoUrl;

	@Column(name = "website_url", length = 500)
	private String websiteUrl;

	/** Format 62xxxxxxxx; terisi = kartu membuka popup WhatsApp (diutamakan daripada website). */
	@Column(name = "whatsapp_number", length = 20)
	private String whatsappNumber;

	/** Label kecil di popup, mis. "Promo Qurban". */
	@Column(name = "promo_badge", length = 30)
	private String promoBadge;

	@Column(name = "promo_title", length = 100)
	private String promoTitle;

	@Column(name = "promo_message", length = 300)
	private String promoMessage;

	/** Pesan awal yang sudah terisi saat chat WhatsApp terbuka. */
	@Column(name = "whatsapp_text", length = 300)
	private String whatsappText;

	/** Urutan tampil; angka kecil di depan. */
	@Column(name = "sort_order", nullable = false)
	private int sortOrder;

	@Column(nullable = false)
	private boolean active = true;

	@Column(name = "created_at", nullable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false)
	private Instant updatedAt;

	@PrePersist
	void onCreate() {
		createdAt = Instant.now();
		updatedAt = createdAt;
	}

	@PreUpdate
	void onUpdate() {
		updatedAt = Instant.now();
	}
}
