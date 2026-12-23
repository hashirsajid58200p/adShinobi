# AdShinobi Design System (`DESIGN.md`)

> Single source of truth for the AdShinobi website redesign (Part C3–C4).
> Grounded in real browser research of five product sites, the AdShinobi extension's own UI (`#09090B` + `#22C55E`), and approved Round 2 copy (Headline B: *"Stop ads before they open a new tab."*).

---

## 1. Five Product Sites Studied (Live Browser Research, Dec 23 2026)

Nothing is copied from these sites; each contributed one structural principle.

| Site | Load status | What works and why | Principle adopted for AdShinobi |
| :--- | :--- | :--- | :--- |
| **Linear** (`linear.app`) | HTTP 200 | Near-black ground with `1px` low-opacity hairlines, left-aligned tight display type, zero glowing blobs, and a real interactive tabbed workspace above the fold. | Use monochrome carbon surfaces and `1px` hairlines for structure; reserve `#22C55E` strictly for active protection states, primary CTA, and the demo blade slash. |
| **Raycast** (`raycast.com`) | HTTP 200 | Short 2-line display heading, single primary button, quiet secondary technical line, and a realistic OS window showcase proving the product in motion. | Frame the live streaming demo inside a crisp browser-chrome stage with realistic extension controls instead of decorative illustrations. |
| **Ghostty** (`ghostty.org`, substituted after `mullvad.net` hit `ERR_CONNECTION_RESET`) | HTTP 200 | Lets the live running terminal window carry ~75% of visual authority with zero eyebrow badges, zero filler cards, and crisp dark surfaces. | Cut all decorative kickers, fake badges, and filler metrics so the interactive demo carries the opening viewport. |
| **Tailscale** (`tailscale.com`) | HTTP 200 | Plain-spoken headline, interactive scenario switcher, and a sharp product status popover with real concrete readouts (`Online`, latency, IP). | Pair the interactive demo with real tabular counters (`0 new tabs`, `5 popups stopped`) and faithful extension status UI. |
| **Zed** (`zed.dev`) | HTTP 200 | Architectural `1px` grid framing, high-contrast typography, and real interactive DOM controls inside the hero preview instead of static mock images. | Make the streaming demo a genuine interactive DOM widget (real toggle, Play button, popup stack, blade slash, live counter) usable by mouse and keyboard. |

---

## 2. Visual Direction & Palette

Dark-first interface matching the AdShinobi Chrome/Edge/Firefox extension directly (neutral carbon black, zero blue tint, emerald functional accent).

| Token | Value | Role | Contrast check |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#09090B` | Page ground (carbon black) | Base |
| `--bg-surface` | `#111114` | Primary containers, demo browser chrome | Subtle step over canvas |
| `--bg-elevated` | `#18181C` | Controls, popup header, table head | Clear layer separation |
| `--bg-hover` | `#222228` | Hover/active interactive fill | — |
| `--border-hairline` | `rgba(244, 244, 245, 0.09)` | Section dividers, table hairlines | Crisp structure |
| `--border-strong` | `rgba(244, 244, 245, 0.17)` | Stage frames, secondary buttons | Tactile edge |
| `--text-primary` | `#F4F4F5` | Headings, primary copy | `18.3:1` on `#09090B` |
| `--text-secondary` | `#A8A8B3` | Body paragraphs, descriptions | `8.5:1` on `#09090B` (WCAG AAA) |
| `--text-muted` | `#8E8E99` | Captions, footnotes, URL bar text | `6.1:1` on `#09090B` (WCAG AA+) |
| `--accent` | `#22C55E` | Primary CTA fill, active switch, blade slash | `8.8:1` on `#09090B` |
| `--accent-hover` | `#4ADE80` | Hover state for primary CTA | `11.5:1` on `#09090B` |
| `--accent-on` | `#052E16` | Text on `--accent` buttons | `7.1:1` on `#22C55E` |
| `--accent-ink` | `#4ADE80` | Links, active status text on dark | `11.5:1` on `#09090B` |
| `--danger` | `#EF4444` | Simulated fake popup warnings / Off state indicator | Semantic warning only |
| `--danger-ink` | `#F87171` | Danger text on `#111114` | `6.8:1` on `#111114` |

### Hard Palette Bans
- Zero purple/blue gradients or ambient neon hero glows.
- Zero gradient text.
- Zero decorative glassmorphism blobs.
- Zero one-sided colored accent bars on cards.

---

## 3. Typography

Two distinct families + functional monospace strictly for URLs, counts, and benchmark data (never as decorative uppercase labels).

| Role | Family | Weights | Scale & Tracking |
| :--- | :--- | :--- | :--- |
| **Display (`--font-display`)** | `Bricolage Grotesque` (Google Fonts, `display=swap`, never Inter) | `600`, `700` | `H1`: `clamp(2.25rem, 5.2vw, 3.75rem)`, `line-height: 1.04`, `letter-spacing: -0.03em`; `H2`: `clamp(1.625rem, 3vw, 2.25rem)`, `line-height: 1.12`, `letter-spacing: -0.025em`; `H3`: `1.1875rem`, `line-height: 1.3` |
| **Body (`--font-sans`)** | `IBM Plex Sans` | `400`, `500`, `600` | Base `16px`, `line-height: 1.6`, max measure `65ch`; lead `1.0625rem–1.1875rem` (`line-height: 1.55`) |
| **Data (`--font-mono`)** | `JetBrains Mono` | `400`, `500`, `600` | `12.5px–14px`, `font-variant-numeric: tabular-nums` strictly for URLs, counters, versions, benchmark counts |

### Typographic Craft Rules
- No eyebrow/kicker tags above headings.
- No single colored/italicized "accent word" inside headlines.
- No decorative `01 / 02 / 03` markers except on the real 3-step install sequence.
- Sentence case across all headings, buttons, and navigation links.
- No `→` arrows appended to button labels.

---

## 4. Layout & Responsive Strategy (390 px Phone First)

Design and verify at **`390 px` first**, then scale cleanly to **`768 px`** and **`1440 px`** (max container `1140 px`, ultra-wide centered with zero stretch).

- **Mobile (`390 px`):** Single-column flow with `16 px` horizontal gutters, `44 px` minimum touch targets, stacked interactive demo controls (Play + AdShinobi switch always reachable with one thumb), clean before/after toggle or stacked comparison frames, horizontal-scroll-safe benchmark table (`overflow-x: auto` wrapper, zero page overflow).
- **Tablet (`768 px`):** Two-column use-case pairs (before/after side by side), 3-column install steps, full horizontal header nav.
- **Desktop (`1440 px`):** Exact 8-section C3 homepage order with generous vertical separation (`88–112 px` between sections, tighter `16–24 px` within groups; always more space above a heading than below it).

### Exact C3 Homepage Section Order
1. **Hero:** Headline B (*"Stop ads before they open a new tab."*), 1-sentence subheadline, `Download for Chrome` button (`/install`), quiet Edge/Firefox + GPL-3.0 note, transitioning immediately into the live demo.
2. **Interactive Live Demo (Centrepiece):** Clearly labelled `Interactive demo — simulated streaming page`. Simulated video player (`streamhub.example`) with `Play video` and `AdShinobi: On / Off` switch. **Off:** 5 fake popup traps stack inside the demo box (never real browser tabs) while playback stays blocked. **On:** diagonal emerald blade slash sweeps the popups away, video plays (`00:04 / 42:18`), and live counter shows `5 popups stopped · 0 new tabs opened`.
3. **Three Real Use Cases:** Streaming click-traps, Shorts + opt-in AI slop feeds, and parent/sibling download mirrors — each paired with real Chromium before/after screenshots (`usecase-1..3-{before,after}.png`).
4. **How It Works (3 Steps):** Download v2.0.0 zip → Load & pin in `chrome://extensions` → Browse normally.
5. **Price and Privacy:** Free (GPL-3.0), no accounts, no analytics, private-window memory-only counts, and plain explanation of why all-sites access is needed.
6. **Measured Results (With Misses):** Live build-time import from `docs/benchmarks/latest.json` (AdShinobi vs uBOL Basic & Complete; leads with visible ads and broken pages; includes honest misses paragraph + link to `/compare`).
7. **FAQ:** 5 essential questions (YouTube, Detection, Firefox, Phones, All-sites permissions) using native accessible `<details>` / `<summary>`.
8. **Final Install Band:** *"Ready to stop surprise tabs?"* + `Download for Chrome` + `Inspect source on GitHub`.

---

## 5. Imagery & Mascot Rules

- **Zero AI-generated hero art or illustrations** on the website (`web-hero.webp` and `web-feeds.webp` removed from homepage).
- **Mascot stays small:** Header/footer brand icon (`24–28 px`), empty states, and `404.astro` only.
- **Real product proof everywhere else:** Sharp real Chromium screenshots (`usecase-1..3-{before,after}.png`, `popup-overview.png`, `install-chrome-extensions.png`) and faithful HTML/CSS extension popup controls matching `src/entrypoints/popup/App.tsx`.

---

## 6. Motion Specification (Strict Restraint)

Motion lives in **two places only** across the entire site:

1. **Signature Demo Motion — Blade Slash (`transform`, `opacity`, `clip-path` only):**
   - **Purpose:** Explanation + state indication (visually demonstrates AdShinobi cutting stacked popup traps out of the player).
   - **Mechanism:** When the user switches AdShinobi from `Off` → `On` (or clicks Play while `On` with popups visible), a single crisp diagonal emerald blade line (`#22C55E` core, `2px` crisp edge, `transform: translate3d(...) rotate(-24deg) scaleX(...)`, `260ms` `cubic-bezier(0.16, 1, 0.3, 1)`) sweeps across the demo viewport while the 5 fake popup cards split and clear (`transform: translate3d(...) scale(0.95)` + `opacity: 0`, `220ms` `cubic-bezier(0.23, 1, 0.32, 1)`, staggered `25ms`).
   - **Interruption:** Driven by CSS class transitions / WAAPI animation cancellation so rapid toggling never glitches or restarts mid-flight.
2. **One Scroll Sequence — Use-Case Before/After Reveal:**
   - A single clean scroll-linked progression (or scrubbed clip/opacity reveal on the 3 use-case proofs via lightweight IntersectionObserver / CSS `view()` where supported, zero heavy scroll hijacking). No scattered fade-ins on every card or section.

- **Reduced Motion (`@media (prefers-reduced-motion: reduce)`):** Disables blade sweep translation and scroll movement; swaps demo state via a clean `120ms` opacity transition straight to the playing video.
- **Hover Gating:** Subtle control hover states gated inside `@media (hover: hover) and (pointer: fine)`.

---

## 7. Three Hero Concepts (For Owner Selection Before Build)

Rendered at `1440×900` (desktop) and `390×844` (phone) in `docs/design-concepts/`:

1. **Concept 1 — Viewport Split (`concept-1-split`):** Asymmetric 2-column desktop hero (`5fr / 7fr`). Left column carries Headline B, 1-sentence subhead, and emerald CTA; right column houses the interactive simulated streaming window right above the fold.
2. **Concept 2 — Stage First with Live Extension Popup (`concept-2-stage`):** Compact centered headline + CTA above a wide 1120 px browser stage that docks the **faithful AdShinobi popup UI** (`Protection On/Off` power button, blocked count, per-site toggle) directly beside the streaming player.
3. **Concept 3 — Architectural Command Rail (`concept-3-rail`):** Crisp `1px` drafting-grid framing; split editorial top band (monumental left H1, right-aligned subhead + CTA) separated by a hairline from a full-width streaming demo with an explicit top control rail and floating toolbar badge.
