# Informed Consent Form & 40-Minute Study Protocol

> **Ethics Reminder:** Obtain departmental ethics / IRB approval before recruiting or testing any participants. Replace bracketed placeholders `[...]` with your institution and supervisor details.

---

## Part A — Participant Informed Consent Form

**Study Title:** Evaluating the Impact of Avatar-Based Social Interaction Features on Social Presence and Collaboration in Multi-User Virtual Environments  
**Researcher:** `[Your Name]`, `[Department / University]`  
**Supervisor:** `[Supervisor Name]`, `[Email]`  

### 1. Purpose of the Study
You are invited to participate in an academic Human–Computer Interaction (HCI) research study investigating how lightweight social interaction features (such as avatar gestures and optional personal space boundaries) affect communication, collaboration, social presence, and comfort in a 2D browser-based virtual room.

### 2. What You Will Do (~40 Minutes)
Working in a group of 3 university students on separate laptops, you will:
1. Complete a short anonymous demographic form (2 min).
2. Practice moving and chatting in the SocialSpace 2D virtual room (3 min).
3. Complete **two 7-minute collaborative ranking tasks** (one in Version A and one in Version B), each followed by a short questionnaire (5 min each).
4. Participate in a brief 6-minute group interview about your experience.

### 3. Voluntary Participation & Right to Withdraw
Your participation is completely voluntary. You may mute any participant, leave the virtual room, skip any question, or withdraw from the study at any time without penalty or explanation.

### 4. Privacy, Anonymity & Data Handling
- You will use an assigned anonymous **Participant ID** (e.g., `P01`) instead of your real name.
- The software automatically logs anonymized interaction timings (task completion time, task score, message count/word count, gesture usage, and personal space toggles). **Raw chat message text is not stored in the research log files.**
- All questionnaires and interview notes are stored under anonymous IDs and will only be used for academic research and coursework reporting.

### 5. Consent Declaration
- [ ] I have read and understood the study information above.
- [ ] I understand that my participation is voluntary and I can withdraw at any time.
- [ ] I agree to participate in this study and allow my anonymized data to be used in the research report.

**Participant ID:** `________`  |  **Date:** `____________`  |  **Signature:** `____________________`

---

## Part B — 40-Minute Facilitator Session Script

| Step | Duration | Facilitator Actions |
| :--- | :--- | :--- |
| **01. Intro & Consent** | 3 min | Welcome the 3 students. Explain purpose neutrally (do not tell them which version is "better"). Assign anonymous IDs (e.g., `P01`, `P02`, `P03`) and collect signed consent forms. |
| **02. Demographics** | 2 min | Share the Demographic Google Form link. Confirm each participant enters their assigned Participant ID. |
| **03. Tutorial & Practice** | 3 min | In `/admin`, configure the room (e.g., `G01`) to **Practice** + their first assigned condition. Have all 3 join via your laptop's LAN URL. Let them test WASD/Arrow movement, chat, task board buttons, Mute, and Leave Room (plus gestures & personal space if starting in Version B). |
| **04. First Task** | 7 min | In `/admin`, switch the room to the group's **Condition 1** and **Task 1** (per `02_counterbalancing_schedule.md`). Read the scenario aloud, then click **▶ Start Timer**. Observe quietly without intervening unless a technical issue occurs. |
| **05. Post-Task Survey 1** | 5 min | Once submitted (or timer ends), verify the CSV/JSON files appear in `/admin`. Have participants complete Post-Task Questionnaire 1 (Social Presence, SUS, SEQ, Comfort). |
| **06. Break & Switch** | 2 min | Short stretch break. In `/admin`, switch the room to **Condition 2** and **Task 2**. Briefly demonstrate the Version B controls if they are moving from A → B. |
| **07. Second Task** | 7 min | Read the second scenario aloud and click **▶ Start Timer**. |
| **08. Post-Task Survey 2** | 5 min | Have participants complete Post-Task Questionnaire 2. |
| **09. Group Interview** | 6 min | Conduct the semi-structured group interview using `04_interview_guide.md`. Thank participants and debrief them on the study goals. |
