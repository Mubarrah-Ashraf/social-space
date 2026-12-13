# HCI Principles Traceability, Heuristic Evaluation & Accessibility Audit

Use this document during your pilot testing (Day 4) and your final project defense to justify every interface decision in **SocialSpace**.

---

## 1. HCI Principle-to-Feature Traceability Matrix (Defense Reference)

| HCI Principle | Exact Implementation in SocialSpace |
| :--- | :--- |
| **Affordance** | Elevated buttons with clear hover/active states, distinct color swatches, and clickable canvas room. |
| **Signifiers** | Emoji icons paired with text labels (`👋 Wave`, `👍 Agree`, `✋ Hand`, `😊 Smile`, `🛡️ Personal Space`) and keyboard shortcut badges (`1`–`4`, `B`, `Esc`). |
| **Feedback** | Instant floating gesture bubbles above avatars, live rank-count updates (`3/5 ranked`), active button highlights, and toast notification when a personal space boundary prevents overlap. |
| **Visibility of System Status** | Top bar displays Room Code, active Condition (`Version A` vs `Version B`), live 7-minute countdown timer, and online participant count. |
| **Consistency** | Identical layout, typography, colors, chat, task board, and safety controls across Version A and Version B. |
| **Mental Models** | 2D room resembles a familiar meeting room with a central collaborative table and top shared whiteboard. |
| **Cognitive Load** | Clean 3-column layout and strictly 4 core gestures in Version B to avoid toolbar clutter. |
| **Recognition rather than Recall** | All gestures and ranking actions (`+ Add`, `↑`, `↓`, `✕`) are visibly displayed — no memorized slash commands required. |
| **User Control & Freedom** | Instant gesture dismissal (`Esc`), one-click local Mute/Unmute, Leave Room button in both versions, and optional Personal Space toggle. |
| **Error Prevention** | Confirmation dialog before final task submission; Submit disabled until 5 items are ranked; server + client collision prevention blocks accidental avatar overlap when Personal Space is enabled. |
| **Accessibility** | High-contrast palette, visible `:focus-visible` outlines, ARIA live regions (`role="timer"`, `role="status"`), text labels alongside all icons, and full keyboard movement/shortcuts. |
| **Social Presence** | Expressive avatar gestures and synchronized real-time movement foster awareness of teammates as real people. |
| **Proxemics** | Spatial movement around a shared table plus toggleable personal space boundary halo (`75px` radius). |
| **CSCW** | Real-time synchronized Top-5 collaborative task board paired with group text chat. |
| **Privacy by Design** | Anonymous Participant IDs only, informed consent notice on join screen, and research logger records chat word counts without storing raw chat text. |
| **Social Translucence** | Active gestures and personal space shields are visible both on avatars in the 2D room and as badges in the Participants list. |

---

## 2. Nielsen's 10 Usability Heuristics Evaluation Checklist

Conduct this audit with 1–2 peers before your pilot study. Rate any issue `0` (None) to `4` (Usability Catastrophe).

| # | Heuristic | Check in SocialSpace | Severity (0–4) | Notes / Fix |
| :---: | :--- | :--- | :---: | :--- |
| 1 | Visibility of system status | Are room code, timer, condition, and online users always clear? | | |
| 2 | Match between system and real world | Does the meeting room & ranking task feel intuitive without jargon? | | |
| 3 | User control and freedom | Can users easily undo a rank edit, clear a gesture, mute, or leave? | | |
| 4 | Consistency and standards | Are button styles and labels uniform across Version A and B? | | |
| 5 | Error prevention | Does the app prevent premature submission and avatar boundary overlap? | | |
| 6 | Recognition rather than recall | Are all controls visible without memorizing commands? | | |
| 7 | Flexibility and efficiency of use | Do keyboard shortcuts (`WASD`, `1–4`, `B`, `Esc`) work smoothly? | | |
| 8 | Aesthetic and minimalist design | Is the screen free of unnecessary clutter during the 7-min task? | | |
| 9 | Help users recognize/recover from errors | Are disabled button states and boundary notifications clear? | | |
| 10 | Help and documentation | Are movement hints and task instructions concise and visible? | | |

---

## 3. Accessibility Quick Checklist (WCAG 2.1 AA)

- [ ] All interactive controls can be reached and activated via `Tab` + `Enter`/`Space`.
- [ ] Focus indicator (`3px solid #2563eb`) is clearly visible on every button and input.
- [ ] Text-to-background contrast ratio meets >= 4.5:1 for normal text.
- [ ] No information relies solely on color (avatars have text Participant IDs; gestures have both emoji and text labels).
- [ ] Chat input typing does not accidentally trigger `WASD` or `1–4` avatar shortcuts.
