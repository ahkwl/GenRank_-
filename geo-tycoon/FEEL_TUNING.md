# Feel Tuning — GEO 에이전시 타이쿤 (Godot 4.6)

## Expressive Register
- **Register**: **Character / Playful (Restrained Arcade-Tycoon)** — snappy squash-and-stretch bounces on pixel staff & rank badges, glowing data packet trails, crisp floating numbers, and restrained camera nudge on rival alerts. Never obscures numbers or text.

## Weak Moments Targeted
1. **Clicking a marketing channel feels like a dry form submit** → Fix: clicking immediately dispatches 3–5 glowing cyan/gold pixel data packets flying along Bezier arcs from the assigned staff desk into the target AI monitors, bouncing the staff sprite (`scale 1.25×0.8 → 1.0`) and spawning floating `+$Δ` score pops.
2. **Weekly AI scan feels instant and flat** → Fix: 0.45s animated AI monitor scan wave + staggered rank-ladder highlight + clear visual distinction between positive climb (mint/gold burst) and rival shock (crimson monitor flash + 4px damped camera kick).
3. **Failure cause ambiguity** → Fix: Trust-depletion failure (contract terminated) triggers a distinct red stamp + descending chime, clearly separated from Week-4 target-missed evaluation.

## Effect Budgets & Guardrails
- Max simultaneous flying packets: `16`
- Max simultaneous floating popups: `12`
- Camera shake clamped to `<= 6px` and exponentially damped back to `Vector2.ZERO` within `0.25s`.
- All presentation animations are purely visual; game simulation state updates deterministically in `tycoon_engine.gd` so headless tests produce identical results regardless of frame animation.
