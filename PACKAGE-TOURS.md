# Serandib invitation samples

The preview image and View design link on each package open a dialog in the invitations page. A direct link to the same fragment opens the same dialog. The browser’s Back button, the close control and Escape return to the collection. Without JavaScript the links point to the corresponding stills in A closer look.

| Package | Sample wedding | In-page link |
| --- | --- | --- |
| Essential | Nila & Milan | [Essential](invitations.html#essential-demo) |
| Signature | Anuki & Thevin | [Signature](invitations.html#signature-demo) |
| Luxury | Mira & Kavi | [Luxury](invitations.html#luxury-demo) |

The page and all nine demonstration screens ship together. Each set in `assets/collection/` has a cover (1), second scene (0) and gallery (2). The gallery arrows select a scene, and clicking that picture starts the interactive sample at the selected scene. The viewer uses regions of the local 360 × 640 screens for photographs. Update those coordinates in `invitation-viewer.js` if the artwork changes.

The viewer runs locally in a shadow root, with its own `invitation-viewer.css`. Guest responses are fictional previews in memory only. The viewer never sends an RSVP, contacts WhatsApp or loads third-party content. Copy invitation link uses the current page and a package fragment. The consultation form, pricing and Custom brief remain separate from the demos.

When testing, open the three designs from both sections, check the individual screens, mobile sizing, language controls, sample responses, Back, Escape and enquiry links. Keep alternate demo hosts disabled.
