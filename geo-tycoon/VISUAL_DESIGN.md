# Visual Design — GEO 에이전시 타이쿤 (을지로 기획사 데스크 에디션)

## Concept-Derived Tags
- `euljiro-paper-desk` (concept-derived: warm sunlit Korean ad-agency wooden desk & manila folders)
- `corkboard-pin-telemetry` (concept-derived: pinned sticky notes & red-string rank tags replacing neon dashboards)
- `vermilion-stamp-tactile` (concept-derived: physical rubber approval stamp, tear-off desk calendar, red landline phone)

## Visual Phrase
> "A sunlit Euljiro ad-agency director's walnut desk where paper proposals are approved with a heavy vermilion ink stamp while sticky notes climb a corkboard wall."

## Anti-AI-Slop Guardrails (Explicit Constraints)
- **Forbidden**: purple/blue gradients, dark neon SaaS panels, emoji icons, colored side-stripe cards, repetitive equal-sized card grids, glowing frosted glass boxes, and buzzword copy ("AI 기반", "한눈에", "인사이트", "스마트한").
- **Required**: tactile physical stationery metaphors (corkboard, pinned notes, tabbed paper proposals, wooden rubber stamp, tear-off desk calendar, red office phone, inked verdict seal) + specific, concrete Korean copy.

## 5-Color Role-Based Palette (Zero Blue/Purple Neon)
| Role | Hex | Gameplay Meaning |
|---|---|---|
| Warm Paper Cream | `#F4EBD6` / `#E7D9B9` | Proposal sheets, sticky notes, crisp readable ink surface |
| Walnut & Cork | `#6B442A` / `#C49363` | Executive desk wood, framed wall corkboard backdrop |
| Typewriter Ink | `#1F1B16` / `#52463A` | Primary body copy, borders, outlines, high-contrast legibility |
| Vermilion Stamp Red | `#C43628` | Approval stamp, danger alerts, trust drop, red office phone |
| Forest Green & Brass | `#2E6F4E` / `#C68B2C` | Rank climb confirmation, budget brass coins, S-grade wax seal |

## High-Density Pixel Asset Handoff (`geo-tycoon/art/euljiro_desk.px.js`)
- `desk_scene.png` (320×180): sunlit studio plaster wall, framed corkboard with wood molding & shadow, warm brass lamp, solid walnut desk with wood plank seams, pencil cup, coffee ring.
- `stamp_wood.png` (36×36): turned-wood handle rubber stamp with red ink pad rim.
- `ink_approved.png` (48×24): distressed vermilion ink stamp imprint.
- `calendar_desk.png` (40×44): wire-bound desk tear-off calendar.
- `phone_red.png` (42×34): classic red Korean office desk phone.
- `portrait_director.png` (36×36): agency director in rolled-up cream shirt & glasses.
- `portrait_client_ok.png` / `portrait_client_warn.png` (36×36): client CEO portrait reacting to Trust level.
- `seal_gold.png` (38×38): embossed brass/gold wax seal for S-grade contract completion.
- `memo_slip.png` (16×12): folded paper memo slip that flies from the stamped proposal onto the corkboard.
