# University Course Project Report
## Course Code: BCS515B – Artificial Intelligence
### 3rd-Year B.Tech / B.E. Computer Science and Engineering

---

# Title: Intelligent Agent for Smart Home Automation

**Student Name:** [Your Name Here]  
**University Seat Number (USN):** [Your USN / Roll No]  
**Department:** Computer Science and Engineering  
**Academic Year:** 2026 – 2027  
**Course Code & Title:** BCS515B – Artificial Intelligence  

---

## Abstract

With the rising adoption of IoT-enabled residential environments, automated home management requires intelligent agents capable of balancing multiple conflicting objectives: human comfort, energy conservation, and life safety. This project presents the design, implementation, and empirical verification of an **Intelligent Agent for Smart Home Automation**. 

The system implements a **Hybrid Rule-Based and Utility-Based Architecture** augmented with a deterministic **Priority Conflict Resolution Arbiter**. The agent continuously perceives real-time continuous and discrete environmental percepts from four primary sensors: temperature (°C), ambient light (Lux), occupancy (PIR boolean and occupant count), and smoke/hazard detection. 

The agent operates across three distinct priority tiers:
1. **Tier 1 (Safety Preemption, Priority 100):** Immediate hazard mitigation during fire or smoke events, overriding comfort cooling and energy-saving modes to prevent hazard propagation.
2. **Tier 2 (Occupant Comfort Optimization, Priority 50–65):** Active regulation of HVAC cooling/heating and adaptive illumination based on real-time occupant presence.
3. **Tier 3 (Energy Conservation, Priority 40):** Deactivation of idle loads and setback conditioning during room vacancy.

All five required university assignment test cases were systematically verified with 100% test passing accuracy. The accompanying interactive web dashboard provides real-time sensor simulation, automated environmental drift, interactive visual floorplan rendering, live utility computation, and an exportable audit action log.

---

## 1. Introduction & Project Objectives

### 1.1 Background
An **Intelligent Agent** is an autonomous entity that perceives its environment through sensors and acts upon that environment through actuators to achieve specified goals (Russell & Norvig, *Artificial Intelligence: A Modern Approach*). In smart environments, simplistic threshold triggers (e.g., standard thermostats) are insufficient because domestic environments are dynamic, multi-objective, and prone to conflicting operational demands.

### 1.2 Problem Statement
> **Problem Statement (BCS515B):**  
> *"Develop an intelligent agent that monitors temperature, occupancy, lighting, and smoke sensors and selects appropriate actions according to comfort, energy efficiency, and safety objectives."*

### 1.3 Technical Requirements
1. Implement rule-based decisions based on utility.
2. Include priority handling for different situations.
3. Simulate sensor inputs and generate an action log.
4. Verify all five university test cases:
   - High temperature: Activate cooling.
   - Low light with occupancy: Switch lights on.
   - Empty room: Apply energy-saving mode.
   - Smoke detected: Trigger an alert.
   - Conflicting rules: Apply safety priority.

---

## 2. System Architecture & PEAS Analysis

### 2.1 The PEAS Framework

| PEAS Element | Description in Smart Home Intelligent Agent |
| :--- | :--- |
| **Performance Measure (P)** | • **Safety Maximization:** Instant response time (< 100 ms) to smoke/fire hazards.<br>• **Comfort Maximization:** Maintain ambient temperature at 22°C–24°C and illuminance at 350–550 Lux when occupied.<br>• **Energy Efficiency:** Minimize electrical wattage consumption ($W$) by shutting down idle devices when vacant.<br>• **Multi-Attribute Utility:** $U_{\text{total}} = w_s U_s + w_c U_c + w_e U_e$. |
| **Environment (E)** | • **Partially Observable:** Sensor measurements have bounds and noise.<br>• **Dynamic:** External weather, daylight, and occupant movements change continuously.<br>• **Continuous:** Temperature and Lux values are continuous real numbers.<br>• **Sequential:** Previous HVAC thermal output impacts current temperature state.<br>• **Multi-Objective:** Simultaneously optimizes comfort, energy, and safety. |
| **Actuators (A)** | 1. Smart HVAC Compressor (OFF, COOLING_HIGH, COOLING_MED, COOLING_ECO, HEATING).<br>2. Smart Dimmable Lighting Controller (OFF, DIM_ECO, NORMAL, FULL, EMERGENCY_AMBER).<br>3. Acoustic Emergency Siren (NORMAL, WARNING, CRITICAL_ALARM 95dB).<br>4. Fire Suppression Sprinkler Solenoid (OFF, ACTIVE).<br>5. Emergency Air Exhaust Fan (OFF, LOW, EMERGENCY_EXHAUST).<br>6. Power Grid Distribution Relay (NORMAL, ECO_SAVER, EMERGENCY_ISOLATION). |
| **Sensors (S)** | 1. Ambient Temperature Sensor (Range: 10°C to 50°C).<br>2. Ambient Light Sensor (Range: 0 to 1000 Lux).<br>3. Passive Infrared (PIR) Occupancy Sensor (Boolean & Count).<br>4. Photoelectric/Ionization Smoke Sensor (Hazard detected boolean). |

---

### 2.2 System Architecture Diagram

```mermaid
flowchart TD
    subgraph Sensors["Environment Sensors (Percepts)"]
        S1["🌡️ Temperature Sensor (°C)"]
        S2["💡 Light Sensor (Lux)"]
        S3["🚶 Occupancy Sensor (PIR)"]
        S4["🔥 Smoke / Fire Sensor"]
    end

    subgraph Agent["Intelligent Agent (Aegis-HomeAI)"]
        PV["Percept Vector: [T, L, Occ, Smoke]"]
        RE["Rule Engine (Condition-Action Matching)"]
        PR["Priority Arbiter (Safety Tier Preemption)"]
        UC["Utility Calculator (Comfort, Energy, Safety)"]
        AC["Actuator Dispatcher"]
    end

    subgraph Actuators["Home Actuators (Actions)"]
        A1["❄️ HVAC Compressor"]
        A2["💡 Smart Dimmable Lights"]
        A3["🚨 Emergency Siren"]
        A4["🚿 Fire Sprinkler Valve"]
        A5["🌀 Exhaust Ventilation"]
        A6["⚡ Power Grid Profile"]
    end

    subgraph Logger["Audit & Monitoring"]
        LOG["Timestamped Action Log (CSV/JSON)"]
        DASH["Interactive Web Dashboard"]
    end

    Sensors --> PV
    PV --> RE
    RE --> PR
    PR --> UC
    UC --> AC
    AC --> Actuators
    AC --> LOG
    AC --> DASH
```

---

## 3. Mathematical Formulation of Utility Functions

A key technical requirement of BCS515B is implementing decisions based on **Utility**. The agent evaluates candidate actions across three distinct utility components normalized between $0\%$ and $100\%$:

### 3.1 Occupant Comfort Utility ($U_{\text{comfort}}$)
When the room is occupied, comfort depends on ambient temperature $T$ and illuminance $L$:
$$U_{\text{comfort}} = \max\left(0, 100 - \left( \text{Penalty}_{\text{temp}} + \text{Penalty}_{\text{light}} \right)\right)$$

Where:
$$\text{Penalty}_{\text{temp}} = \min(60, |T - 23.0| \times 6.0)$$
$$\text{Penalty}_{\text{light}} = \begin{cases} 
\min\left(40, \frac{300 - L}{300} \times 40\right) & \text{if } L < 300\text{ Lux} \\
0 & \text{if } 300 \le L \le 750\text{ Lux} \\
\min\left(20, \frac{L - 750}{250} \times 20\right) & \text{if } L > 750\text{ Lux}
\end{cases}$$

*(When the room is unoccupied, $U_{\text{comfort}} = 100\%$ as no occupants suffer discomfort).*

### 3.2 Energy Efficiency Utility ($U_{\text{energy}}$)
Evaluates electrical load $P_{\text{watts}}$ relative to peak operational capacity $P_{\text{max}} = 2600\text{ W}$:
$$U_{\text{energy}} = \max\left(0, 100 - \frac{P_{\text{watts}}}{P_{\text{max}}} \times 100\right) - \text{WastePenalty}$$

Where $\text{WastePenalty} = 40\%$ if actuators remain active in an empty room.

### 3.3 Safety Utility ($U_{\text{safety}}$)
$$U_{\text{safety}} = \begin{cases} 
100\% & \text{if Smoke} = \text{False} \\
85\% & \text{if Smoke} = \text{True AND Critical Alarms + Exhaust Active (Mitigated)} \\
0\% & \text{if Smoke} = \text{True AND Hazard Unaddressed (Catastrophic Failure)}
\end{cases}$$

### 3.4 Multi-Objective Total Utility ($U_{\text{total}}$)
$$U_{\text{total}} = w_{\text{safety}} \cdot U_{\text{safety}} + w_{\text{comfort}} \cdot U_{\text{comfort}} + w_{\text{energy}} \cdot U_{\text{energy}}$$

The weighting factors adapt dynamically to environmental severity:
- **Emergency State (Smoke = True):** $w_{\text{safety}} = 0.90, w_{\text{comfort}} = 0.05, w_{\text{energy}} = 0.05$ (Safety dominates completely).
- **Vacant State (Occupancy = False):** $w_{\text{safety}} = 0.20, w_{\text{comfort}} = 0.10, w_{\text{energy}} = 0.70$ (Energy conservation dominates).
- **Normal Occupied State:** $w_{\text{safety}} = 0.20, w_{\text{comfort}} = 0.50, w_{\text{energy}} = 0.30$ (Balanced comfort and efficiency).

---

## 4. Priority Conflict Resolution Matrix

When condition-action rules trigger conflicting actuator states, the agent applies strict **Priority Tier Preemption**:

| Rule ID | Category | Priority Tier | Condition | Actuator Directives | Preemption Authority |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **R_SAFETY_SMOKE** | SAFETY | **100 (Highest)** | $\text{Smoke} = \text{True}$ | Alarm: CRITICAL_ALARM<br>Sprinkler: ACTIVE<br>Exhaust: EMERGENCY_EXHAUST<br>HVAC: OFF (Prevent fanning flames) | **Preempts all Comfort and Energy rules.** |
| **R_SAFETY_OVERHEAT**| SAFETY | **90** | $T \ge 45^\circ\text{C}$ | Alarm: WARNING<br>HVAC: COOLING_HIGH | Preempts energy eco rules. |
| **R_COMFORT_HIGH_TEMP**| COMFORT| **65** | $T > 28^\circ\text{C} \land \text{Occupied}$ | HVAC: COOLING_HIGH (22°C setpoint) | Preempts idle baseline. |
| **R_COMFORT_LOW_LIGHT**| COMFORT| **60** | $L < 300\text{ Lux} \land \text{Occupied}$ | Lights: ON (70% - 100%) | Preempts light shutoff. |
| **R_ENERGY_EMPTY_ROOM** | ENERGY | **40** | $\neg\text{Occupied} \land \neg\text{Smoke}$ | Lights: OFF<br>HVAC: OFF / Standby<br>Grid: ECO_SAVER | Active only when room vacant. |
| **R_STANDBY_BASELINE** | ENERGY | **10** | Optimal $T, L \land \text{Occupied}$ | HVAC: OFF, Lights: DIM_ECO (30%) | Default baseline. |

---

## 5. University Test Cases & Experimental Results

All 5 test cases mandated in course BCS515B were executed against the intelligent agent engine:

### Test Case 1: High Temperature -> Activate Cooling
- **Inputs:** Temperature = 34.0°C, Light = 450 Lux, Occupancy = True, Smoke = False.
- **Expected Action:** Activate HVAC Cooling.
- **Observed Agent Action:** HVAC state set to `COOLING_HIGH` with setpoint 22.0°C; power consumption 2005W.
- **Utility:** Comfort = 40.0%, Energy = 22.9%, Safety = 100.0%, Total = 46.9%.
- **Verification Status:** **PASSED ✓**

### Test Case 2: Low Light with Occupancy -> Switch Lights ON
- **Inputs:** Temperature = 23.5°C, Light = 80 Lux, Occupancy = True, Smoke = False.
- **Expected Action:** Switch Smart Lighting ON.
- **Observed Agent Action:** Lighting state set to `FULL` at 100% brightness (120W) to compensate for 80 Lux darkness.
- **Utility:** Comfort = 67.7%, Energy = 95.2%, Safety = 100.0%, Total = 82.4%.
- **Verification Status:** **PASSED ✓**

### Test Case 3: Empty Room -> Apply Energy-Saving Mode
- **Inputs:** Temperature = 26.0°C, Light = 400 Lux, Occupancy = False, Smoke = False.
- **Expected Action:** Engage Energy-Saving mode (Lights OFF, HVAC Eco/Standby).
- **Observed Agent Action:** Lighting state set to `OFF`, HVAC set to `OFF`, Power grid switched to `ECO_SAVER` (5W standby load).
- **Utility:** Comfort = 100.0%, Energy = 99.8%, Safety = 100.0%, Total = 99.9%.
- **Verification Status:** **PASSED ✓**

### Test Case 4: Smoke Detected -> Trigger Alert
- **Inputs:** Temperature = 30.0°C, Light = 350 Lux, Occupancy = True, Smoke = True.
- **Expected Action:** Trigger emergency alarms and active hazard mitigation.
- **Observed Agent Action:** Alarm set to `CRITICAL_ALARM` (95dB strobe), Sprinklers set to `ACTIVE`, Exhaust Fan set to `EMERGENCY_EXHAUST`, HVAC forced to `OFF`.
- **Utility:** Safety = 85.0%, Total = 83.5%.
- **Verification Status:** **PASSED ✓**

### Test Case 5: Conflicting Rules -> Apply Safety Priority
- **Inputs:** Temperature = 38.5°C (Demands High Cooling), Occupancy = False (Demands total power shutdown), Smoke = True (Hazard emergency).
- **Conflict Identified:**
  - Rule `R_COMFORT_HIGH_TEMP` demands high-power cooling.
  - Rule `R_ENERGY_EMPTY_ROOM` demands full electrical shutoff.
  - Rule `R_SAFETY_SMOKE` demands emergency sirens, sprinklers, and HVAC shutdown.
- **Arbitration Result:** Safety Priority (Tier 1, Priority 100) preempted both Comfort and Energy rules. The agent forced the HVAC to `OFF` to prevent air circulation from feeding the fire.
- **Verification Status:** **PASSED ✓**

---

## 6. Software Implementation & Tools

- **Frontend Dashboard:** Pure HTML5, CSS3 Glassmorphism, and Vanilla JavaScript (ES6+). Zero external frameworks required.
- **Python Agent:** Standalone Object-Oriented script (`agent.py`) utilizing Python Standard Library (Dataclasses, Typing, Datetime).
- **Execution Portability:** Runs in any modern web browser simply by double-clicking `index.html`.

---

## 7. Conclusion
The developed Intelligent Agent fulfills all requirements specified in the BCS515B syllabus. By combining condition-action rules with quantitative multi-objective utility functions and a safety preemption arbiter, the system demonstrates robust, fail-safe autonomous decision-making for residential automation.
