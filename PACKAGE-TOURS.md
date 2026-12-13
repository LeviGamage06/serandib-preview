# Animated invitation package tours

The Digital Invitations page now contains three square, automatically scrolling design tours. They use fifteen actual 1024×1024 browser captures of the existing fictional invitations: four Essential, five Signature and six Luxury scenes. Each design retains its own palette and typography. Screens show real UI; they are a read-only tour, with a separate full-demo link for actual interaction.

## Behaviour

- Starts when a tour is visible; introductory scenes are staggered between packages.
- Smooth vertical motion between scenes, quiet dissolve at the loop boundary.
- Per-card Pause/Play and numbered scene selection. Selecting a scene pauses the automatic tour.
- Pointer hover and keyboard focus suspend automatic changes; explicit Play resumes them.
- Device reduced motion and the existing global motion control stop movement; manual selection still works without animation.
- Data Saver starts paused. Offscreen/hidden-page tours stop scheduling work.
- Only the current scene and a scene requested for display are loaded; no live invitation iframe, audio player or guest API request runs inside the cards.
- A failed scene preserves the current image, displays an error and offers another selection/retry. Without JavaScript the initial poster, package information and demo links remain usable.

Essential previews cover the welcome, wedding day, gallery and WhatsApp/share area. Signature covers welcome, story, Poruwa, Night and RSVP. Luxury covers welcome, events, memories, RSVP, the sample guest desk and seating. Dashboard screenshots contain only seeded fictional guests; no real client records were used. The Essential sharing QR in the captured scene uses the owner review invitation URL and was decoded to verify it.

## Files and build

Markup: invitations.html. Scoped style: invitation-tours.css. Enhancement: invitation-tours.js. Images: assets/invitation-tours/. Existing business controllers and package scope are unchanged.

Use the existing scripts/build.py. The source defaults to local static design previews. Set --invitation-base-url to the approved running invitation application so full-demo links reach the new essential-garden.html, signature-folio.html and luxury-nocturne.html routes. The planning site itself remains static and does not acquire a database dependency. The invitation application remains the separate Python/SQLite service supplied previously.

To run both on Mac, start the previously delivered invitation application on port 3000. In a second terminal in this Serandib source folder:

    python3 scripts/build.py --base-url http://localhost:3333/ --invitation-base-url http://localhost:3000/
    python3 scripts/serve.py --port 3333

Open http://localhost:3333/invitations.html. Keep both terminals running. Production URLs must be explicitly configured; the private Cloud preview is not a permanent production host.

No paid service, new font or new photographic licence was introduced. Captures reuse the existing licensed/owner-provided images, with publication-rights boundaries retained. The removed Kandyan film and section remain absent. The planning site publishes through GitHub Pages.
