# Intelligent Agent for Smart Home Automation
### Course Project: Artificial Intelligence (BCS515B)
**Degree:** 3rd Year Computer Science and Engineering (CSE)

---

## 🌟 Project Overview
This project implements a fully functioning **Intelligent Agent for Smart Home Automation** based on the university curriculum problem statement for course **BCS515B (Artificial Intelligence)**.

The agent monitors four primary sensors:
1. **Temperature (°C)**
2. **Ambient Light (Lux)**
3. **Room Occupancy (PIR sensor)**
4. **Smoke / Hazard Sensor**

It makes rational autonomous decisions by balancing three competing goals:
- **Safety Objective (Priority 100 - Preemptive):** Immediate life-safety emergency mitigation.
- **Occupant Comfort Objective (Priority 50 - 65):** Thermal & visual optimization when occupied.
- **Energy Efficiency Objective (Priority 40):** Minimizing idle wattage draw when empty.

---

## 📂 Project Structure

```text
smart-home-ai-agent/
│
├── index.html          # Interactive Web Dashboard & Floorplan Simulator
├── style.css           # Modern Glassmorphic UI & Animation Styles
├── agent.js            # Core JavaScript Intelligent Agent Decision Engine
├── agent.py            # Standalone Pure Python 3 Implementation
├── PROJECT_REPORT.md   # Complete Academic Project Report for Submission
└── README.md           # Setup, Execution & Viva Guide (This file)
```

---

## 🚀 How to Run the Project (Zero Setup Required!)

### Option A: Interactive Web Application (Recommended for Demo & Viva)
You **do NOT** need to install Node.js, npm, or any external libraries!
1. Navigate to the project folder:
   ```text
   C:\Users\Soumya\.gemini\antigravity\scratch\smart-home-ai-agent
   ```
2. Double-click **`index.html`** to open it in **Google Chrome**, **Microsoft Edge**, or any modern web browser.
3. The dashboard will load instantly with:
   - **Interactive 2D Room Floorplan** showing dynamic lighting, animated HVAC cold air breeze, occupant avatar, and smoke/sprinkler particles.
   - **Real-Time Sensor Sliders** for instant manual testing.
   - **University Test Suite Tab** with 1-click execution for all 5 college test cases.
   - **Action Log & Audit Trail** with CSV and JSON export options.
   - **AI Theory & Viva Preparation Tab** with PEAS specifications and answers to common examiner questions.

---

### Option B: Python Terminal Application (For Code Evaluation)
If your professor or evaluator requests running the Python code directly in the terminal:
1. Open PowerShell or Command Prompt.
2. Navigate to the project directory:
   ```powershell
   cd "C:\Users\Soumya\.gemini\antigravity\scratch\smart-home-ai-agent"
   ```
3. Run the agent script:
   ```powershell
   python agent.py
   ```
   *(Or specify your python path, e.g. `python3 agent.py`)*
4. The script will automatically execute all 5 college test cases, display the percept vectors, show conflict arbitration, calculate utility scores, and print a formatted summary report.

---

## 🧪 Verification of the 5 Mandatory College Test Cases

| Test Case | Scenario / Percepts | Expected Action | Actual Agent Behavior | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Test Case 1** | High Temp (34°C), Occupied | Activate Cooling | HVAC switched to `COOLING_HIGH` (Target 22°C) | **PASSED ✓** |
| **Test Case 2** | Low Light (80 Lux), Occupied | Switch Lights ON | Smart Lighting switched `ON` at 100% brightness | **PASSED ✓** |
| **Test Case 3** | Empty Room (0 Occupants) | Apply Energy-Saving | Lights `OFF`, HVAC `OFF`, Grid in `ECO_SAVER` | **PASSED ✓** |
| **Test Case 4** | Smoke Hazard Detected | Trigger Alert | Alarm `CRITICAL_ALARM`, Sprinklers `ACTIVE`, Exhaust `ON`, AC `OFF` | **PASSED ✓** |
| **Test Case 5** | Conflicting Rules: Temp 38.5°C + Empty Room + Smoke | Safety Priority Override | Fire Safety rule preempts cooling & energy rules. AC forced `OFF`. | **PASSED ✓** |

---

## 💡 Key Features Implemented

1. **Hybrid Architecture:** Combines fast reactive Condition-Action rules with multi-attribute utility optimization.
2. **Priority Conflict Resolution Arbiter:** Enforces strict safety-first preemption (Life Safety > Occupant Comfort > Energy Conservation).
3. **Multi-Attribute Utility Function:**
   $$U_{\text{total}} = w_s U_{\text{safety}} + w_c U_{\text{comfort}} + w_e U_{\text{energy}}$$
4. **Interactive Room Stage:** Real-time visual feedback for cooling airflow, light dimming, smoke clouds, and fire suppression.
5. **Autonomous Environment Drift Simulator:** Simulates diurnal day/night cycles with continuous temperature and light fluctuations.
6. **Complete Audit Trail:** Real-time searchable and filterable action logs with one-click CSV export.

---

## 🎓 University Viva Voce Preparation Quick Guide

Here are the top 5 questions frequently asked by university AI project examiners:

1. **Q: What type of AI agent is this according to Russell & Norvig's taxonomy?**
   - **Ans:** It is a **Utility-Based Agent** integrated with a **Goal-Driven Priority Rule Engine**. Unlike simple reflex agents that act on instantaneous rules without evaluating outcome desirability, this agent calculates a quantitative utility score ($U$) representing how well the current state balances comfort, energy, and safety.

2. **Q: How does the agent resolve conflicts between comfort and energy?**
   - **Ans:** It relies on the Occupancy sensor. When occupants are detected, the utility weight for comfort ($w_c$) increases to 0.50, prioritizing HVAC cooling and lighting. When the room is vacant, the energy weight ($w_e$) rises to 0.70, prioritizing power reduction.

3. **Q: Why does the agent shut down the HVAC during a smoke event even if the temperature is 38°C?**
   - **Ans:** This is a life-safety requirement. Recirculating HVAC fans inject oxygen and distribute toxic smoke throughout the building. Safety has Priority 100, which locks out comfort cooling and engages the emergency exhaust system instead.

4. **Q: What is the PEAS description of your system?**
   - **Performance:** Maximize comfort ($U_c$), minimize power waste ($U_e$), maintain zero hazard ($U_s$).
   - **Environment:** Partially observable, dynamic, continuous, sequential.
   - **Actuators:** HVAC unit, smart dimmable lights, emergency siren, fire sprinklers, exhaust fan, power relay.
   - **Sensors:** Temperature, light photodiode, PIR occupancy, smoke detector.

5. **Q: Can this agent run on hardware like Raspberry Pi or Arduino?**
   - **Ans:** Yes. The modular design of `SensorPercept` and `ActuatorCommand` allows simple integration with GPIO pins, MQTT brokers, or Home Assistant.
