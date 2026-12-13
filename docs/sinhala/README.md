> Historical screenshots and results. Only Digital Invitations now supports switching languages. See [current tests](../BILINGUAL-QA.md).

# Sinhala layout and language review

13 December 2026 · Serandib Wedding Planning

Open [සිංහල](https://levigamage06.github.io/serandib-preview/?lang=si) or [English](https://levigamage06.github.io/serandib-preview/?lang=en). The last selection is stored in this browser if local storage is available. The contact language field remains an independent choice.

## Changes and reproduction checks

- The mobile heading and founders section extended beyond a 320px viewport. Removed the forced single line, made the founders grid shrink to available width and separated the monogram style from Sinhala text.
- The studio caption ran into the mood picker. The photo and picker now occupy separate layout rows. Measured all three themes at ten widths, including their ring, caption and control boundaries.
- Long contact service choices and district names were truncated. Shortened option labels, kept underlying values unchanged and stacked fields where needed.
- A translated city name previously failed to match the English directory. Verified all 99 suggestions and the nationwide option against their English counterparts. Search results still use the existing pricing and location rules.
- Leaving a city input could redraw results between touch-down and click. Skipped the redundant render if the last search already matched the controls. Repeated the first-tap comparison and shortlist flow on all three engines.
- Revised Sinhala headings, narrative, form labels, hints, validation, pricing explanations and dynamic results. Display headings use Noto Serif Sinhala. Reading text uses self-hosted Noto Sans Sinhala from Fontsource with its [OFL license](../../assets/maison-fonts/OFL-sinhala.txt).

## Local verification

| Coverage | Outcome |
| --- | --- |
| Node automated tests and static source/build checks | 25 passed. Both static checks passed |
| Chromium during layout revisions | 13 pages at 320, 360, 390, 768, 844, 1024, 1152, 1440 and 1920 CSS pixels. No document overflow or default select-width warnings on the recheck |
| Expanded content | Seven main routes, 10 widths from 320 to 1920, including 550. No overlapping text flagged by the final geometry check. Controls, tables, decorative layers and hidden content are outside the text intersection check |
| Final Chromium, Firefox, WebKit pass | All 13 pages at 360 and 1440. No page exceptions or document overflow. Chromium axe WCAG 2.0/2.1 A and AA checks reported no violations at these widths |
| Touch flows in three engines | Landscape navigation, invalid input feedback, switch language with a partially filled enquiry, draft creation, Sinhala venue search, comparison, shortlist, budget transfer, gallery and custom invitation prefill passed |
| Direct language links | Chromium mobile entry in Sinhala, search, switch to English, reload and retained service selection passed |

These are emulated viewport and browser-engine tests. Physical phones, native Safari, every OS keyboard and an independent linguistic review were not covered. The interface does not translate embedded screenshots, third-party pages or other people's content. This review did not exercise external mail delivery or private Google Drive automation.

## Visual evidence

[Home at 390px](phone.jpg) · [Studio at 320px](mood320.jpg) · [Studio at 768px](mood768.jpg) · [Studio at 1440px](mood1440.jpg)
