# Serandib website publishing

## Availability

Bridal dressing and wedding invitations accept enquiries. Essential, Signature, Luxury and Custom are invitation options. Other services are fully booked. The directory, planning tools and comparisons remain available for independent research. An enquiry does not reserve a date. The public static form controls service choices in the browser. It cannot enforce inventory on a third-party server.

## Google Sheets

Open the website workbook and use SerandibWeb. Keep link access at Viewer and restrict editing to trusted accounts. This is a public content source. Do not put enquiries, personal contact details, private client photos or secrets anywhere in it. The website reads A1:L100 from tab 730261 only, without credentials. It uses a CSV response as text. No sheet content is executed. The private enquiry workflow is separate.

1. Set Publish to OFF before changing a record. Keep the header, column order and dropdown values. Enter values in rows 2–100 and select ON last.
2. Offer rows use Bridal, Essential, Signature, Luxury or Custom. Enter a short headline (100 characters maximum), numeric percentage from 1 to 100 and two dates in YYYY-MM-DD format. Enter 10 for ten percent. The first currently active row per package wins. The countdown starts at midnight in Sri Lanka and runs through the entire end date. The same date in both columns runs a one-day promotion. Quote any conditions in column L (220 characters maximum). Standard price bands stay unchanged. The date is evaluated by the visitor's device, so confirm the terms before quoting.
3. Home ad YES includes the campaign in the homepage rotation. Countdown defaults to YES even when blank. Turning the countdown off does not change expiry. The bridal offer also appears on its service card. Invitation offers appear alongside their own prices. Selecting a service in the consultation form shows the corresponding offer. The enquiry sends the selected service, not a guaranteed discount.
4. Image rows reference an existing photo key. J needs a direct HTTPS image address and K a useful description (up to 180 characters). Use approved licensed images, ideally compressed WebP or JPEG. A file-viewer link is not a direct link. A repeated photo key updates all its supported uses. Setting hero to ON replaces the main video with a still photo. OFF restores it. Logos, invitation demo screenshots and venue records are separate.
5. Testimonial rows require Home, an approved attribution in D and genuine, consented feedback in L (up to 550 characters). The portrait is optional. Names, quotes, campaign titles and conditions appear as entered. Only Digital Invitations includes the Sinhala switch.
6. Refresh an open page for a manual check. Visible pages poll every 60 seconds. Google caching can cause delays. The last working content is retained briefly during an outage. On continued failure the page reverts to its default images and hides remote promotions and reviews.

## Checks

Run node --test tests/*.cjs, python3 scripts/check.py, python3 scripts/build.py and python3 scripts/check.py _site. For a staging run pass --base-url with the stage URL to build.py.

The local release tests covered the new service menu, old venue link, missing city, a real photo from the protected publishing tab, and local campaign and testimonial fixtures. Chromium, Firefox and WebKit exercised offer navigation, countdown changes, package handoff, review navigation, gallery enlargement, and bilingual offers at simulated widths including 320, 390, 768, 1024 and 1440 pixels. Chromium additionally checked the 13-page language regression, a local form receiver and automatic refresh with an accelerated polling interval. No test discount or review was published by these tests. Native device tests and live email delivery were outside this update.

## Input validation and retest

Rows 2–6 have package targets, 7–17 have photo targets and 18–23 use Home for testimonials. Rows 24–100 support all three record types. Column M is a local input check and is excluded from the public A:L feed. An orange warning means a field needs attention. The check does not certify media availability, schedule activation or consent. Turn OFF before changing fields, select a valid package, enter both dates, and choose whether to show the home ad before publishing.

A real integer appeared as 50 with a trailing decimal separator in the original Google CSV. The number format now uses two decimal places and the parser tolerates the previous format. The test campaign remains disabled. Studio photo selection now resolves absolute URLs and gallery updates refresh the enlarged photo and accessible description together. A simulated HTTP 503 verified removal of stale content after three minutes and restoration after recovery. Number format, invalid date, package selection, overlap priority and exclusive expiry checks are covered by tests/editions.test.cjs.
