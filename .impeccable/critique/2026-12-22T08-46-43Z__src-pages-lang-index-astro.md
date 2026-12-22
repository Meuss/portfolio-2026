---
target: whole site, small local clients
total_score: 26
max_score: 36
na_heuristics: 7
p0_count: 0
p1_count: 4
target_identity: "file:/Users/thomas/web/perso/side-projects/portfolio-2026/src/pages/[lang]/index.astro"
target_fingerprint: "sha256:d71c6e57bdbdafcf1b1a73c0a5b5e580a7aa1dd7d35207610e2c58f2e85d24bd"
target_path: /Users/thomas/web/perso/side-projects/portfolio-2026/src/pages/[lang]/index.astro
timestamp: 2026-12-22T08-46-43Z
slug: src-pages-lang-index-astro
---
Method: dual-agent (A: design review · B: detector, Lighthouse and browser evidence), plus separate conversion, local-search and effects reviews. French pages; form not submitted; no analytics available.

# Critique: whole site, aimed at small local clients

## Scores: 26/36 (heuristic 7 n/a)
1 Status 3; 2 Real-world match 3; 3 Control 3; 4 Consistency 3; 5 Error prevention 3; 6 Recognition 2; 7 n/a; 8 Minimalism 3; 9 Error recovery 3 (source only); 10 Help 3.

## Specificity
Half specific. Specific: wordmark, deck of real sites, badge portrait, "Votre site ici" tile, candid copy. Generic: black/orange/mono, glyph background, numbered bento tiles. Nothing visual says Gruyère.

## Priority issues
- [P1] Wrong projects lead: homepage trio is a nightclub, a personal game and SPIE; /work opens with Info Retour; the butcher is last. Fix: feature Melocoton, Metzgerei Aeberhard, AAS or Käserei; reorder. /impeccable layout
- [P1] Phone gets no proof and almost no wow: deck hidden below 1024px, projects start at 5,370 of 8,284px. Fix: SelectedWork right after Hero, touch deck in hero. /impeccable adapt
- [P1] H1 is only the name; no service or place. Fix: say what and where, name as a small line. /impeccable clarify
- [P1] Phone and WhatsApp first appear at about 7,960px on phone; WhatsApp is an unlabelled icon. Fix: phone-only bar, labelled WhatsApp, no GitHub in contact blocks. /impeccable adapt
- [P2] Price in a closed FAQ row, portrait only on /about, AI pillar names Claude Code. Fix: visible offer, portrait near the CTA, client benefit first. /impeccable clarify

## Detector and measurements
13 advisory source findings, mostly false positives or intentional; two real tiny font sizes in portrait-lanyard.css:57,99. Lighthouse on localhost: 99-100 performance, 100 accessibility and SEO on fr home, work, contact. Empty alts on project screenshots are intentional (duplicate aria-hidden link).

## Persona red flags
Carpenter on phone: six screens of text, no number. Restaurant owner: Käserei and Adler absent from homepage, no testimonial. SME marketing manager: best served, but doubts capacity.

## Signature idea
Hero card "Votre site ici": the visitor types their business name and a labelled sketch of their site appears, then the button carries the name to the contact form.
