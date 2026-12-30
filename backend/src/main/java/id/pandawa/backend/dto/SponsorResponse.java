package id.pandawa.backend.dto;

import id.pandawa.backend.model.Sponsor;

/** whatsappNumber terisi = kartu sponsor membuka popup WhatsApp; selain itu websiteUrl (bila ada). */
public record SponsorResponse(Long id, String name, String logoUrl, String websiteUrl, String whatsappNumber,
		String promoBadge, String promoTitle, String promoMessage, String whatsappText) {

	public static SponsorResponse from(Sponsor s) {
		return new SponsorResponse(s.getId(), s.getName(), s.getLogoUrl(), s.getWebsiteUrl(), s.getWhatsappNumber(),
				s.getPromoBadge(), s.getPromoTitle(), s.getPromoMessage(), s.getWhatsappText());
	}
}
