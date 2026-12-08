---
name: fintech-craft-ui
description: Craft restrained, human-designed institutional fintech interfaces inspired by Stripe, Mercury, Wise, and Linear. Eliminates AI-generated visual tropes (emoji clutter, gradient card soup, verbose tutorial subtext, rainbow badge explosions) in favor of calm whitespace, hairline 1px structure, tabular numbers, and concise micro-copy.
---

# Fintech Craft UI Design System Skill

Follow every rule below when designing or refactoring dashboards, navigation, KPIs, and data tables in this codebase.

## 1. Anti-AI-Slop Discipline
- **Zero Emojis in Chrome or Headings:** Never place decorative emojis (`🏛️`, `⚖️`, `✨`, `🌟`, `👑`, `⚡`, `🛡️`, `🚀`) inside dashboard headers, KPI titles, badges, or alert pills. Use single clean `lucide-react` stroke icons (`strokeWidth={1.75}`) in muted ink tones only where an icon aids scannability.
- **Cut 70% of Subtitles & Prose:** Do NOT write explanatory sentences under headings ("Track your investor network, monitor downline capital...", "Comparative monthly analysis of..."). A section heading + clean inline count or subtle 2–4 word metadata tag is enough.
- **No Rainbow Pill Soup:** Avoid stacking multiple colored `rounded-full` status pills on cards. Limit a card header to at most 1 quiet status tag or inline text link.
- **No Gradient Card Backgrounds / Box-in-Box Clutter:** Keep card surfaces crisp `#ffffff` on a quiet neutral canvas (`#f6f7f9`) with `1px solid #e5e7eb` hairline dividers (`rounded-xl` for panels, `rounded-lg` for controls/rows) instead of bubbly `rounded-3xl` everywhere.

## 2. Color & Visual Hierarchy
- **90% Restrained Neutrals:** `#f6f7f9` canvas, `#ffffff` surface, `#f9fafb` subtle inset rows, `#e5e7eb` borders, `#0b0f19` primary ink, `#64748b` secondary labels.
- **Single Intentional Accent + Obsidian Ink:** Reserve Obsidian `#0f172a` for primary actions and active navigation indicators; use warm Gold `#b45309` / `#d97706` sparingly for brand markers and rank highlights.
- **Semantic Status Restraint:** Use `#059669` (Emerald) strictly for confirmed inflows/verified/credits, `#b45309` (Amber) for pending queues, and `#dc2626` (Rose) strictly for debits/risk/alerts. Never color informational buttons with blue/purple/amber pastel fills.

## 3. Typography, Tabular Figures & Domain Copy
- **Tabular Figures Everywhere:** Apply `tabular-nums` alongside monospace/numeric styling on all USDT balances, KPI totals, percentages, ledger columns, and table amounts so columns align cleanly.
- **Balanced Headings & Concise Labels:** Use `text-wrap: balance` on headings, keep KPI titles concise (2–3 words), and keep every label strictly anchored to **Forex USDT** (`Forex Plans`, `Forex Team Volume`, `Forex Portfolio` — zero `gold`/`bullion`/`grams` wording).

## 4. Accessibility & Modern Web Structure
- Use semantic HTML landmarks (`<nav aria-label="...">`, `<main>`, `<section>`), `<h1>` once per page, sequential heading levels, `aria-pressed` on filter toggles, and `<th scope="col">` on every data table column header.
- Preserve all router `<Link>` targets, modal triggers, interactive drawers, and `useApp()` state bindings cleanly.
