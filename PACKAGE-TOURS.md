# Digital invitation collection

The public invitations page opens the three designs from the [invitation collection](https://invitation-collection.floralbugle1024.chatgpt.site/) in new tabs. The preview and View design link on each card share the same destination.

| Package | Sample wedding | Demo fragment |
| --- | --- | --- |
| Essential | Nila & Milan | `#essential` |
| Signature | Anuki & Thevin | `#signature` |
| Luxury | Mira & Kavi | `#luxury` |

## Updating the collection

The static cards live in `invitations.html`. Keep the package order and price elements in sync with `editions.js`. The comparison headings link back to the corresponding cards. Each Enquire link preselects the package on the Serandib consultation form. The custom brief uses `maison.js` and the published minimum budget.

The nine original 360 × 640 WebP screens from the [reference collection](https://premium-digital-wedding-invitations.pages.dev/#collection) are stored in `assets/collection/`. The numbered files for each package correspond to the left, centre and right screens. The Custom option uses a separate image. The layout and reduced-motion styles are in `invitation-collection.css`. Add new labels and descriptions to `si.js`.

The page loads no live demo frames or guest records. The links and package details remain usable without JavaScript. When checking changes, verify the three destinations, custom brief, Sinhala switch, current offers and enquiry links on both narrow and wide screens.

## Optional standalone review

Omit `--invitation-base-url` for the published collection. To preview the separate standalone application locally, run its server on port 3000 and build the planning site with the following command.

    python3 scripts/build.py --base-url http://localhost:3333/ --invitation-base-url http://localhost:3000/

This option redirects both links on each card to the corresponding standalone route. The standard build uses the public links above.
