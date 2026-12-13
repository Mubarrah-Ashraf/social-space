# Collaborative Task Scenarios & Reference Scoring Rubrics

Both main tasks are designed with **identical structure, identical 7-minute duration, 10 items, Top-5 selection requirement, and identical 0–100 scoring rubric** (implemented automatically in `server/tasks.js`).

---

## Scoring Formula (0–100 Points)

1. **Selection Score (max 60 pts):** Each item has a pre-assigned expert utility weight. The expert Top-5 items carry weights `16, 14, 12, 10, 8` (sum = `60`). The remaining 5 items carry partial weights `4, 3, 2, 1, 0`.
2. **Rank-Order Score (max 40 pts):** For every selected item that belongs in the expert Top 5:
   $$\text{Order Points} = \max\bigl(0,\; 8 - 2 \times |\text{Group Rank} - \text{Expert Rank}|\bigr)$$
   Exact rank match awards `8` points per item (`5 × 8 = 40`).
3. **Total Collaboration Score** = `Selection Score + Rank-Order Score` (`0–100`).

---

## Task 1 — Island Survival Challenge (7 Minutes)

**Scenario:** Your small boat has run aground on a remote, uninhabited tropical island. Rescue is expected within 3–4 days. Collectively select and rank the **5 most useful items** (`1` = most important).

| Expert Rank | Item | Weight | Survival Rationale |
| :---: | :--- | :---: | :--- |
| **1** | Water Filter Bottle | 16 | Dehydration is the most immediate life threat on a tropical island. |
| **2** | First-Aid Kit | 14 | Treats injuries and prevents infection after the boat grounding. |
| **3** | Signal Mirror | 12 | Most reliable daytime signaling device to attract passing rescue craft. |
| **4** | Waterproof Blanket / Tarp | 10 | Provides sun/rain shelter and collects rainwater. |
| **5** | 20m Nylon Rope | 8 | Essential for building shelter and securing gear. |
| 6 | LED Flashlight | 4 | Helpful at night, but limited battery life. |
| 7 | Pocket Multi-Tool | 3 | Useful utility tool, secondary to water, shelter, and signaling. |
| 8 | Regional Sea Map | 2 | Helpful for context, though rescue is coming to the island. |
| 9 | Magnetic Compass | 1 | Limited value when staying near the wreck for rescue. |
| 10 | Wildlife Field Guide | 0 | Low urgency over a 3–4 day wait. |

---

## Task 2 — Mountain Emergency Challenge (7 Minutes)

**Scenario:** A sudden storm has stranded your hiking group on a cold mountain ridge at dusk. Mountain rescue will reach your trailhead by tomorrow afternoon. Collectively select and rank the **5 most useful items** (`1` = most important).

| Expert Rank | Item | Weight | Survival Rationale |
| :---: | :--- | :---: | :--- |
| **1** | Thermal Emergency Blanket | 16 | Hypothermia is the most immediate life threat overnight on a cold ridge. |
| **2** | Insulated Water Flask (2L) | 14 | Prevents high-altitude dehydration and helps regulate body temperature. |
| **3** | Emergency Whistle & Flare | 12 | Critical for alerting search-and-rescue teams in fog and darkness. |
| **4** | Mountain First-Aid Kit | 10 | Treats cold injuries, cuts, and sprains. |
| **5** | Waterproof Headlamp | 8 | Hands-free illumination at dusk and during overnight storm conditions. |
| 6 | High-Calorie Energy Bars | 4 | Helpful for warmth/energy, secondary to shelter and signaling. |
| 7 | Climbing Cord (15m) | 3 | Useful for securing shelter or stabilizing steep terrain. |
| 8 | Topographic Trail Map | 2 | Useful if relocating, though staying put for rescue is safer. |
| 9 | Windproof Goggles | 1 | Helpful in blowing snow, lower priority than core warmth and signaling. |
| 10 | Action Camera | 0 | No survival utility in an overnight storm. |
