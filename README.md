# SocialSpace — Multi-User Virtual Environment for HCI Research

**Research Title:** *Evaluating the Impact of Avatar-Based Social Interaction Features on Social Presence and Collaboration in Multi-User Virtual Environments*

SocialSpace is a lightweight, browser-based 2D multiplayer virtual meeting room built with **Node.js, Express, Socket.IO, HTML5 Canvas, and CSS/JavaScript** for within-subject HCI experimentation.

---

## Quick Start (Running on Your Laptop)

1. **Install dependencies** (already done if `node_modules/` exists):
   ```bash
   npm install
   ```
2. **Start the server:**
   ```bash
   npm start
   ```
3. **Connect participants on the same Wi-Fi / hotspot:**
   - The terminal prints your laptop's local network URL (e.g., `http://192.168.1.10:3000`).
   - Open that URL on each participant's laptop.
4. **Open the Researcher Control Panel on your laptop:**
   - Open `http://localhost:3000/admin` in your browser.
   - Configure the Room Code (e.g., `G01`), Condition (`Version A` or `Version B`), and Task (`Practice`, `Island Survival`, or `Mountain Emergency`), then click **▶ Start Timer**.

---

## Experimental Conditions

| Feature | Version A (Basic — Control) | Version B (Socially Enhanced — Experimental) |
| :--- | :---: | :---: |
| Anonymous Participant ID & Room Join | ✅ | ✅ |
| 2D Virtual Meeting Room & WASD/Arrow Movement | ✅ | ✅ |
| Real-Time Multiplayer Sync & Group Text Chat | ✅ | ✅ |
| Shared Collaborative Ranking Board (10 → Top 5) | ✅ | ✅ |
| Safety Controls (Mute User & Leave Room) | ✅ | ✅ |
| **4 Avatar Gestures** (`👋 Wave`, `👍 Agree`, `✋ Hand`, `😊 Smile`) | ❌ | ✅ |
| **Optional Personal Space Boundary** (with overlap prevention) | ❌ | ✅ |

---

## Automated Verification & Data Analysis

- **Run end-to-end 3-client automated test suite:**
  ```bash
  npm test
  ```
- **Aggregate session logs into Jamovi-ready CSVs:**
  ```bash
  npm run analyze
  ```
- **Research Instruments & Templates:** See the [`research/`](./research/) folder for consent forms, 40-min protocol, counterbalancing schedule, questionnaires (Social Presence, SUS, SEQ, Comfort), interview guide, rubrics, heuristic checklist, and literature review matrix.
