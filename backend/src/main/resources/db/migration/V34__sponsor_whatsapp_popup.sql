-- Sponsor tanpa website/sosmed bisa diarahkan ke WhatsApp lewat popup promo di aplikasi member.
-- whatsapp_number terisi = kartu sponsor membuka popup (lebih diutamakan daripada website_url).
ALTER TABLE sponsor
    ADD COLUMN whatsapp_number VARCHAR(20),
    ADD COLUMN promo_badge     VARCHAR(30),
    ADD COLUMN promo_title     VARCHAR(100),
    ADD COLUMN promo_message   VARCHAR(300),
    ADD COLUMN whatsapp_text   VARCHAR(300);
