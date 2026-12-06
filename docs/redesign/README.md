# Redesign proof pairs (Pass 3)

Each pair puts our section (dark theme, local build) next to the matching
framer.com section, cropped from the study renders in
`~/workspace/ai-cv-coach-framer3/framer-study/` (letter-page renders of the
1919px-viewport full pages). One pair per section per width (1440 / 390).

## Limitation

There is NO framer.com 390px reference — the study browser could not resize.
The 390 pairs reuse the framer desktop crop and are labelled as such; the
390 layout is judged against the inferred mobile pattern, not a real
framer.com mobile render.

## Notes

- Hero: the brief overrides framer.com's centred prompt-box hero with a
  left-aligned headline + full-width editor demo.
- FAQ: the brief specifies an accordion; framer.com's pricing FAQ is
  all-open with no chevron.
- Templates pairs show the top of the grid (the full section is 2568px
  tall at 1440 and 7344px at 390); the full screenshots are in
  `~/workspace/ai-cv-coach-framer3/redesign-screenshots/`.

## Framer sources

- Nav: framer-home-01.png (y 0.03–0.12) — framer.com home — nav + hero top
- Hero: framer-home-01.png (y 0.10–0.63) — framer.com home — centred hero + demo frame
- Proof row: framer-home-01.png (y 0.72–0.80) — framer.com home — logo row
- Spotlight — Your CV, as a website: framer-home-02.png (y 0.03–0.42) — framer.com home — HAUS canvas (biggest product section)
- Templates gallery: framer-templates-02.png (y 0.03–0.98) — framer.com/templates — template grid
- Tailor to a job: framer-home-03.png (y 0.04–0.30) — framer.com home — Design with an agent
- ATS view: framer-home-05.png (y 0.03–0.30) — framer.com home — CMS panel
- Privacy ledger: framer-home-04.png (y 0.04–0.30) — framer.com home — Connect your AI with MCP
- Cover letter: framer-home-03.png (y 0.28–0.62) — framer.com home — Run your CMS / Code with an agent
- How it works: framer-home-02.png (y 0.50–0.98) — framer.com home — 3 steps (agent / canvas / publish)
- FAQ accordion: framer-pricing-07.png (y 0.08–0.95) — framer.com/pricing — FAQ (all-open, narrow column)
- Closing CTA: framer-home-09.png (y 0.58–0.92) — framer.com home — 'Your next idea starts here' + prompt box
- Footer: framer-home-10.png (y 0.02–0.65) — framer.com home — footer columns + bottom bar
