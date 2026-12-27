# Serandib Wedding Planning

Public wedding planning site for Sri Lankan celebrations. The static site includes venue search and shortlists, budget and checklist tools, portfolio galleries, consultation, and interactive digital invitation demos.

## Develop locally

Requires Python 3 and Node.js for the test suite. The site has no package installation step.

```sh
node --test tests/*.test.cjs
python3 scripts/check.py
python3 scripts/build.py --base-url http://localhost:3000/
python3 scripts/check.py _site
python3 scripts/serve.py --port 3000
```

Open http://localhost:3000/. Use the supplied server for MP4/MP3 byte ranges.

## Publish

The existing GitHub Pages workflow validates the source, builds the project for the configured Pages URL, and deploys `_site`. The public site is https://levigamage06.github.io/serandib-preview/.

The Digital Invitations page links directly to three published demos. The image previews are served locally. See [the invitation collection](PACKAGE-TOURS.md) for preview assets and the optional review host.

Consultation submits through FormSubmit. See [Email activation](EMAIL-ACTIVATION.md) for mailbox-side verification. The email and WhatsApp draft options give couples a direct way to contact Serandib.
