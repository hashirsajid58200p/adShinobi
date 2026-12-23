# Project Skills Lockfile (`.agents/skills/`)

Installed at project level in `.agents/skills/<name>/SKILL.md` per Antigravity Customization System documentation (`agy-customizations/SKILL.md` & `docs/skills.md`). Every `SKILL.md` and included script was read and audited before installation. No scripts were executed during installation. If any skill instruction conflicts with the AdShinobi project brief, the project brief wins.

| Repository | Pinned Commit (Full SHA) | Installed Skills | Audit Notes |
| :--- | :--- | :--- | :--- |
| `github.com/pbakaus/impeccable` | `ffe5389fa7e3e17b82239604f6837ea1b15e47d6` | `impeccable` | Installed `SKILL.md` + `reference/` only. Omitted `scripts/impeccable` binary auto-downloader launcher (skill runs cleanly using pure Markdown references + Playwright). |
| `github.com/Leonxlnx/taste-skill` | `bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb` | `taste-skill`, `taste-copywriting` | Installed `SKILL.md` + `references/` only. Stripped auto-executing `hooks: Stop` shell command from `taste-skill/SKILL.md` and omitted unaudited `scripts/`, `tools/`, `assets/`, and `subskills/`. |
| `github.com/anthropics/skills` | `719bc4d770751e89b8937629f8f37a2f87bcdef070` | `frontend-design`, `webapp-testing` | Audited `scripts/with_server.py` (106 lines, stdlib-only server wrapper) and `examples/*.py`. |
| `github.com/emilkowalski/skill` | `82d613b20ae1ef6e8c1951232d8f8edabf784f95` | `animate`, `review-animations` | Pure Markdown (`SKILL.md`, `RECIPES.md`, `STANDARDS.md`), zero scripts. |
| `github.com/greensock/gsap-skills` | `aed9cfd3277740755f6bfc1155c7aa645403b760` | `gsap-timeline`, `gsap-scrolltrigger`, `gsap-performance` | Pure Markdown, zero scripts. |
| `github.com/coreyhaines31/marketingskills` | `52e78c716af775e50b80f72025413872aa0b09b5` | `product-marketing`, `customer-research`, `copywriting`, `copy-editing`, `cro`, `seo-audit`, `ai-seo`, `schema` | Audited `cro/scripts/screen-counts.mjs` (135 lines, zero-dep local text counter) and `ai-seo/scripts/check-ai-crawlers.mjs` (498 lines, zero-dep `robots.txt` / crawler checker). Omitted `evals/`. |
| `github.com/blader/humanizer` | `772ddef05eaca885ea74a24eb3ff56c96a200a3b` | `humanizer` | Pure Markdown (`SKILL.md`), zero scripts. |
| `github.com/vercel-labs/agent-skills` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | `web-design-guidelines` | Pure Markdown (`SKILL.md`, `references/command.md`), zero scripts. |
