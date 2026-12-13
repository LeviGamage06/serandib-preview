# Serandib release verification · 13 December 2026

## Current scope — Digital Invitations only

Only invitations.html offers English and Sinhala. Its preference is stored separately from the previous site-wide key. The other 12 pages load in English even with the previous preference or a Sinhala query parameter. The preferred contact language on the enquiry form is independent. Embedded images, media and external services retain their original language.

- 24 Node tests passed. Source and built-site checks passed for links, assets and JavaScript syntax.
- Local Chromium, Firefox and WebKit passed on 13 pages at 320, 390, 768, 1024 and 1440 CSS pixels with no document overflow. Checked stored language, explicit URL choices, switching, preview selection, prices and the English consultation handoff from a Sinhala custom brief. Emulation does not establish physical device support.
- A local HTTP receiver captured the multipart enquiry in each engine. Verified CC, return URL, file integrity, text values including Sinhala, and absence of spreadsheet formulas in the test sheet. This checks what the browser sends.
- Owner screenshots show an earlier matching enquiry in both accounts, one in Spam and one in Trash. Both show attachment indicators. Only one screenshot shows the XLSX filename. Neither file was opened for comparison. Normal Inbox placement is unconfirmed. A separate live retest reached FormSubmit human verification. No new delivery or Drive sync is claimed.

## Historical site-wide test record (superseded)

Site revision d81b140. The public site is hosted on GitHub Pages. The owner-only Drive automation is separate.

| Check | Result |
| --- | --- |
| Node automated suite | 24 passed |
| Static build, JavaScript syntax, local links and assets | Passed on source and generated site |
| Local Chromium, Sinhala to English and back, stored choice and document width | 13 routes at 360, 390, 768, 1024 and 1440 CSS pixels. No document overflow detected |
| English automated accessibility and responsive checks during development | Chromium 39 route/width checks, Firefox 26, WebKit 26. No violations reported by the selected axe WCAG 2.0/2.1 A and AA checks |
| Chromium internal link requests | 97 distinct URLs successful |
| Menu and escape, motion preference, keyboard tabs, venue filters, comparison, shortlist, budget, gallery, service selection, draft links, invalid forms, intercepted valid submission | Local Chromium, Firefox and WebKit journey checks passed |
| Venue filters and shortlist | Chromium passed at five widths, including no-price and outdoor cases |
| Studio ring playback | Chromium passed at 360, 390, 550, 768, 1024 and 1440 pixels |
| Synthetic multipart request | Local receiver on Chromium, Firefox and WebKit. Correct CC, return URL, language, service and XLSX. Archive integrity and literal values including Sinhala, phone and formula-like message checked |
| Hosted pages | 13 direct page URLs returned HTTP 200. Chromium at 390px retained Sinhala across navigation, switched both ways, and had no document overflow |
| Hosted submission | FormSubmit returned its human verification screen. The test stopped there. No confirmation of mailbox activation, receipt, attachment delivery, or redirect |
| Owner register | Simulated Gmail and Drive with a real synthetic XLSX. Parsing, repeat sync, file update, wrong account and bad file checks passed. No Google authorisation, trigger or private file confirmed |

## Findings and limits

First runs exposed untranslated dynamic labels, a missing translated textarea placeholder, and test harness problems. Dynamic labels and the placeholder were addressed. WebKit request interception omitted file bytes, so an HTTP receiver was used to validate the actual multipart body. Firefox timed out waiting for full media load on a basic local server. The functional rerun used a byte-range server and DOM readiness. This does not verify every media codec or full-load event in Firefox.

The site switch translates the site interface, not words embedded in invitation screenshots, media, third-party verification pages or browser-native controls. Proper names and original package names remain. No native Safari, real phones, professional linguistic review, exhaustive screen-reader review or guarantee of every possible error string. The consultation form keeps the standard FormSubmit table template. Branded formatting is in the Excel attachment. Contact data is not persisted by this site in local storage. The owner integration relies on signed, intact email copies and needs a live Google test.
