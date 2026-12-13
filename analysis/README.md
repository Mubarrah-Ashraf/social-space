# Statistical Analysis Guide (Jamovi + Node.js Aggregator)

## Step 1 — Export Automated System Metrics
After completing your group sessions, run:
```bash
npm run analyze
```
This reads all anonymized `*_summary.json` files from `data/sessions/` (automatically skipping `practice` sessions) and creates two **Jamovi-ready CSV files** inside `analysis/output/`:
1. `jamovi_group_paired.csv` — Paired group-level outcomes (`score_a` vs `score_b`, `time_sec_a` vs `time_sec_b`, `chats_a` vs `chats_b`, etc.).
2. `jamovi_gesture_summary.csv` — Version B gesture frequencies (`wave`, `agree`, `hand`, `smile`), personal space toggles, and blocked boundary overlaps.

---

## Step 2 — Prepare Survey Scores (Google Forms Export)
From your Google Forms Post-Task Questionnaire export, compute per-participant scores for Condition A and Condition B:
- **Social Presence (1–5):** Mean of Section A items 1–8.
- **SUS (0–100):** `((Q1-1) + (5-Q2) + (Q3-1) + (5-Q4) + (Q5-1) + (5-Q6) + (Q7-1) + (5-Q8) + (Q9-1) + (5-Q10)) * 2.5`.
- **SEQ (1–7):** Raw score of Section C item 1.
- **Social Comfort (1–5):** Mean of Section D items 1–5.

Arrange in wide format with one row per participant (`participant_id, group_code, sp_a, sp_b, sus_a, sus_b, seq_a, seq_b, comfort_a, comfort_b`).

---

## Step 3 — Run Paired Comparisons in Jamovi
1. Open **Jamovi** → **File → Open** → select `jamovi_group_paired.csv` (or your survey wide CSV).
2. Go to **Analyses → T-Tests → Paired Samples T-Test**.
3. Move each pair (e.g., `score_b` and `score_a`) into **Paired Variables**.
4. Check the following options:
   - **Student's** (parametric paired t-test)
   - **Wilcoxon rank** (non-parametric alternative — especially important when sample size is small, e.g., 4–8 groups)
   - **Assumption Checks → Normality test (Shapiro-Wilk)**
   - **Additional Statistics → Mean difference, Effect size (Cohen's d), Confidence interval (95%), Descriptives**
   - **Plots → Descriptives plots**
5. **Group Clustering Note:** Because individual survey responses come from 3-person groups, also compute group-level means (average of the 3 participants per group) and verify whether the direction of effects matches the individual-level paired tests. Report both transparently in your paper.
