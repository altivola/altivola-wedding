# Titip Undang feature backlog

The redesign follows a review of [temuya.com](https://temuya.com/) on 2026-11-27: its home page, theme previews, the no sign-up builder, the photobooth and camera demos, and the pricing and FAQ pages. Titip Undang (called Hari Bersama until 29 Nov 2026) uses its own themes, art and copy. The earlier backlog came from the kondangan.app dashboard review and is covered by the items below.

## Done

1. **Try without signing up.** Pick a theme, enter the couple's names, and build. Drafts without an account last 3 days and are claimed after sign-in. [Reference](https://temuya.com/en/coba-tanpa-daftar)
2. **Section builder.** Sections with "needs your details" badges, a visibility switch per field, sample content that only previews show, `@wanita` and `@pria` name variables, drag to reorder, and a live phone and desktop preview where clicking a section opens it. [Reference](https://temuya.com/editor/onboarding)
3. **Themes with envelopes.** Themes in five collections (Sinematik, Klasik, Ilustrasi, Ceria, Nusantara), each with its own cover and opening, photo frames and photobooth frame, plus a gallery with collection filters, search and sort. [Reference](https://temuya.com/en/themes)
4. **Events per guest.** Up to three events, and each guest sees only the events they are invited to. [Reference](https://temuya.com/en/undangan-per-acara)
5. **RSVP, QR and check-in.** Guests who say yes get a QR. The door scans it, with name search, walk-ins, undo and an offline queue as fallbacks. [Reference](https://temuya.com/en/buku-tamu-digital)
6. **Photobooth.** Five layouts, theme frames, a 3-2-1 capture on the guest's phone, and a shared album. [Reference](https://temuya.com/en/photobooth)
7. **Disposable camera.** A roll of 24 shots with no preview, five film looks with a date stamp, and an album the couple opens when ready. [Reference](https://temuya.com/en/disposable-camera)
8. **Guest tools.** CSV and spreadsheet import, CSV export, WhatsApp template, share links for group chats, and wishes the couple can hide. [Reference](https://temuya.com/en/pricing)
9. **Painted opening scenes.** Each theme has its own painted scene, a smaller thumbnail for theme cards, and its SVG art as the fallback. [Reference](https://temuya.com/themes/preview/cat-nap)
10. **English site and Studio.** One ID and EN switch drives the site and every Studio screen. The invitation keeps its own language setting. [Reference](https://temuya.com/en)
11. **Cleanup on a schedule.** A daily Worker cron (02:00 WIB) removes unclaimed drafts and guest albums past their keep date.
12. **Quick fill.** The key details on one screen with a live preview. It opens by itself for an empty invitation.
13. **Link previews.** A shared invitation link shows the couple, the date and the cover photo in WhatsApp.
14. **Songs.** Ten wedding songs from official YouTube uploads, any YouTube link, or an MP3 or M4A upload.
15. **Album limits.** One account keeps 50 guest photos across its weddings, and guest photos are removed 90 days after the last event. The Studio has a ZIP download. When the album is short, the Studio links to the contact page (topic photos), and the owner gives that wedding a bigger album by hand (see the README).
16. **Album Plus by QRIS (taken out on 13 Dec 2026).** Rp 49.000 once per wedding for 500 guest photos, paid by the Charming Store QRIS and confirmed by hand. It is switched off until it is worth running. The last version that has it is commit `b105ecb`. The `album_upgrades` table and the bigger album stay, so the owner can still give one wedding more room.
17. **Site pages.** Privacy, terms and contact pages (`/privasi`, `/ketentuan`, `/kontak`).
18. **Owner alerts for contact messages.** A new message on /kontak is emailed to the owner through Resend (`OWNER_ALERT_EMAIL`), with the sender, the topic and the text. Reply goes to the sender when they left an email, and a phone number gets a WhatsApp link.
19. **Google only sign-in.** GitHub is no longer offered, because couples rarely have an account there. The privacy page names Google only.

## First release

1. **Bring Album Plus back with a payment gateway.** Turn a bigger album on by itself after payment (today `album_upgrades.status = 'paid'` is set by hand), and move guest photos to R2 once sales pay for it. [Reference](https://temuya.com/en/pricing)

## Found in the 12 Dec 2026 review (not started)

1. **Site basics.** The app answers 200 with the home page for every unknown path, including `/robots.txt`, `/sitemap.xml` and `/favicon.ico`. Add a real robots.txt and sitemap.xml, return 404 for unknown paths, and replace the bare English "Not Found" page with a styled one (the invalid invitation page already has one).

## Follow-up releases

1. **Email sign-in link.** Add it once a mail provider is set up (Resend needs a domain, planned for January 2027), and mention it on the privacy page again.
2. **Preview link for family.** A link that expires after 1 to 7 days and cannot RSVP or send wishes. [Reference](https://temuya.com/en/coba-tanpa-daftar)
3. **Add-ons.** Extra album strips and camera rolls on top of a plan. [Reference](https://temuya.com/en/pricing?for=photobooth)
4. **More event types.** Birthday and office events reuse the builder with their own sections and themes. [Reference](https://temuya.com/editor/onboarding)
5. **Hijab and no alcohol variants.** Themes that draw people get a hijab option and a variant without wine glasses. [Reference](https://temuya.com/en/themes)
6. **Usher accounts.** Let a helper scan at the door without the couple's login. [Reference](https://temuya.com/en/buku-tamu-digital)
7. **Notifications for the couple.** Tell the couple about new RSVPs and wishes.
8. **Song search.** Bring back the CC0 Openverse search, and look for Indonesian wedding songs with a license that allows reuse.
9. **Set it up for me.** A request form for couples who want help filling in the invitation. [Reference](https://temuya.com/en/pricing)
