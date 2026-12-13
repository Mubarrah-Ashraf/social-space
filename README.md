# SocialSpace — Multi-User Virtual Environment for HCI Research

**Research Title:** *Impact of Avatar-Based Social Interaction Features on Social Presence and Collaboration in Multi-User Virtual Spaces*

SocialSpace is a lightweight, browser-based 2D multiplayer virtual meeting room built with **Node.js, Express, Socket.IO, HTML5 Canvas, and CSS/JavaScript** for within-subject HCI experimentation.

---

## Quick Start (Single-URL App)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the server:**
   ```bash
   npm start
   ```
3. **Open in browser:**
   - **Virtual Room (Version A & B + Built-in Experiment Controls):** `http://localhost:3000` (or the local Wi-Fi IP printed in your terminal)
   - **Post-Task Questionnaire Form:** `http://localhost:3000/survey` (also linked automatically after submitting a task)
4. **Switch Conditions & Download Logs:**
   - Click **⚙️ Experiment Controls** in the top bar inside any room to switch between **Version A (Basic)** and **Version B (Enhanced)**, select **Practice / Island / Mountain**, start/pause/reset the 7-minute timer, or download recorded CSV/JSON logs.

---

## Experimental Conditions

| Feature | Version A (Basic — Control) | Version B (Socially Enhanced — Experimental) |
| :--- | :---: | :---: |
| Unique Anonymous Participant ID & Room Join | ✅ | ✅ |
| 2D Virtual Meeting Room & WASD/Arrow Movement | ✅ | ✅ |
| Real-Time Multiplayer Sync & Group Text Chat | ✅ | ✅ |
| Shared Collaborative Ranking Board (10 → Top 5) | ✅ | ✅ |
| Safety Controls (Mute User & Leave Room) | ✅ | ✅ |
| **4 Avatar Gestures** (`👋 Wave`, `👍 Agree`, `✋ Hand`, `😊 Smile`) | ❌ | ✅ |
| **Optional Personal Space Boundary** (with overlap prevention) | ❌ | ✅ |

---

## Automated Testing & Data Analysis

- **Run automated 3-client test suite:**
  ```bash
  npm test
  ```
- **Aggregate session logs & survey responses into Jamovi-ready CSVs:**
  ```bash
  npm run analyze
  ```
- **Research Instruments & Templates:** See the [`research/`](./research/) folder for consent form, 40-min protocol, counterbalancing schedule, questionnaires, rubrics, heuristic evaluation checklist, and literature review matrix.
