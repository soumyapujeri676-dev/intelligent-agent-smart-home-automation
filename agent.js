/**
 * Intelligent Agent for Smart Home Automation
 * Artificial Intelligence (Course BCS515B)
 * Production SaaS Edition
 * 
 * Core AI Agent Architecture:
 * - Hybrid Rule-Based & Multi-Attribute Utility-Based Decision Making
 * - Priority-Based Conflict Resolution (Safety > Comfort > Energy)
 * - PEAS Framework Implementation
 * - Comprehensive Input Validation & Scenario Presets
 */

// ==========================================
// 1. DATA MODELS & PERCEPT STRUCTURE
// ==========================================

class SensorPercept {
    constructor({ temperature = 24.0, light = 500, occupancy = false, occupantCount = 0, smoke = false }) {
        this.temperature = parseFloat(temperature);   // in Celsius (°C)
        this.light = parseInt(light);                 // in Lux (0 - 1000)
        this.occupancy = Boolean(occupancy);          // true / false
        this.occupantCount = parseInt(occupantCount); // integer >= 0
        this.smoke = Boolean(smoke);                  // true / false (fire hazard)
        this.timestamp = new Date();
    }

    validate() {
        const errors = [];
        const warnings = [];

        if (isNaN(this.temperature)) {
            errors.push("Temperature value cannot be empty or non-numeric.");
        } else if (this.temperature < -10 || this.temperature > 65) {
            warnings.push(`Extreme temperature detected (${this.temperature}°C). Standard sensor envelope is -10°C to 60°C.`);
        }

        if (isNaN(this.light)) {
            errors.push("Light illuminance value cannot be empty.");
        } else if (this.light < 0 || this.light > 2000) {
            warnings.push(`Light illuminance (${this.light} Lux) is outside standard indoor scale (0-1500 Lux).`);
        }

        if (this.occupancy && this.occupantCount <= 0) {
            this.occupantCount = 1; // Auto-correct consistency
        }
        if (!this.occupancy && this.occupantCount > 0) {
            this.occupancy = true; // Auto-correct consistency
        }

        return {
            isValid: errors.length === 0,
            errors,
            warnings
        };
    }
}

class ActuatorCommand {
    constructor() {
        this.hvacMode = "OFF";          // "OFF" | "COOLING_HIGH" | "COOLING_MED" | "COOLING_ECO" | "HEATING" | "FAN_ONLY"
        this.hvacTargetTemp = 23.0;     // Target temperature in °C
        this.lightState = "OFF";        // "OFF" | "DIM_ECO" (30%) | "NORMAL" (70%) | "FULL" (100%) | "EMERGENCY_AMBER"
        this.lightBrightness = 0;       // 0 to 100 %
        this.alarmState = "NORMAL";     // "NORMAL" | "WARNING" | "CRITICAL_ALARM"
        this.sprinklerState = "OFF";    // "OFF" | "ACTIVE"
        this.ventilationState = "OFF";  // "OFF" | "LOW" | "NORMAL" | "EMERGENCY_EXHAUST"
        this.powerGridMode = "NORMAL";  // "NORMAL" | "ECO_SAVER" | "EMERGENCY_ISOLATION"
        this.safetyOverride = false;    // Safety tier lock flag
    }
}

// ==========================================
// 2. UTILITY FUNCTION CALCULATOR
// ==========================================

class UtilityCalculator {
    /**
     * Compute individual and multi-attribute utility scores:
     * U_comfort ∈ [0, 100]
     * U_energy  ∈ [0, 100]
     * U_safety  ∈ [0, 100]
     * U_total   = w_s * U_s + w_c * U_c + w_e * U_e
     */
    static calculate(percept, actuatorState) {
        // --- 1. Comfort Utility (U_c) ---
        let comfortScore = 100;
        
        if (percept.occupancy) {
            // Optimal temperature is 23°C
            const tempDiff = Math.abs(percept.temperature - 23.0);
            const tempPenalty = Math.min(60, tempDiff * 6); // Max 60 penalty points
            
            // Light comfort: 300 - 750 Lux
            let lightPenalty = 0;
            if (percept.light < 300) {
                lightPenalty = Math.min(40, ((300 - percept.light) / 300) * 40);
            } else if (percept.light > 750) {
                lightPenalty = Math.min(20, ((percept.light - 750) / 250) * 20);
            }

            comfortScore = Math.max(0, 100 - (tempPenalty + lightPenalty));
        } else {
            // Unoccupied: no human discomfort experienced
            comfortScore = 100; 
        }

        // --- 2. Energy Efficiency Utility (U_e) ---
        let powerWatts = 5; // Standby draw

        switch (actuatorState.hvacMode) {
            case "COOLING_HIGH": powerWatts += 2000; break;
            case "COOLING_MED":  powerWatts += 1400; break;
            case "COOLING_ECO":  powerWatts += 800;  break;
            case "HEATING":      powerWatts += 1800; break;
            case "FAN_ONLY":     powerWatts += 150;  break;
            case "OFF": default: break;
        }

        powerWatts += (actuatorState.lightBrightness / 100) * 120; // Up to 120W lighting
        if (actuatorState.ventilationState === "NORMAL") powerWatts += 80;
        if (actuatorState.ventilationState === "EMERGENCY_EXHAUST") powerWatts += 300;
        if (actuatorState.alarmState === "CRITICAL_ALARM") powerWatts += 50;

        const maxPower = 2600;
        let energyScore = Math.max(0, 100 - (powerWatts / maxPower) * 100);

        // Waste penalty when room is empty but high loads run
        if (!percept.occupancy && (actuatorState.lightState !== "OFF" || actuatorState.hvacMode.includes("HIGH"))) {
            energyScore = Math.max(0, energyScore - 40);
        }

        // --- 3. Safety Utility (U_s) ---
        let safetyScore = 100;
        if (percept.smoke) {
            if (actuatorState.alarmState === "CRITICAL_ALARM" && 
                actuatorState.ventilationState === "EMERGENCY_EXHAUST") {
                safetyScore = 85; // Countermeasures active and mitigating hazard
            } else {
                safetyScore = 0;  // Severe hazard unmitigated
            }
        }

        // --- Multi-Objective Weighted Total Utility ---
        let weights = { safety: 0.50, comfort: 0.30, energy: 0.20 };
        
        if (percept.smoke) {
            weights = { safety: 0.90, comfort: 0.05, energy: 0.05 };
        } else if (!percept.occupancy) {
            weights = { safety: 0.20, comfort: 0.10, energy: 0.70 };
        } else {
            weights = { safety: 0.20, comfort: 0.50, energy: 0.30 };
        }

        const totalScore = (weights.safety * safetyScore) + 
                           (weights.comfort * comfortScore) + 
                           (weights.energy * energyScore);

        return {
            comfortScore: Math.round(comfortScore),
            energyScore: Math.round(energyScore),
            safetyScore: Math.round(safetyScore),
            totalScore: Math.round(totalScore),
            powerWatts: Math.round(powerWatts),
            weights
        };
    }
}

// ==========================================
// 3. RULE-BASED DECISION & PRIORITY ENGINE
// ==========================================

class Rule {
    constructor({ id, name, priority, condition, action, category, description }) {
        this.id = id;
        this.name = name;
        this.priority = priority;     // 100 = Emergency, 50-65 = Comfort, 40 = Energy, 10 = Baseline
        this.condition = condition;
        this.action = action;
        this.category = category;     // "SAFETY" | "COMFORT" | "ENERGY"
        this.description = description;
    }
}

class SmartHomeAgent {
    constructor() {
        this.agentName = "Aegis-HomeAI Enterprise v3.0 (BCS515B)";
        this.lastPercept = null;
        this.currentActuators = new ActuatorCommand();
        this.utilityHistory = [];
        this.actionLog = [];
        this.rules = [];
        this.initializeRules();
    }

    initializeRules() {
        // TIER 1: SAFETY RULES (PRIORITY 90 - 100: PREEMPTIVE)
        this.rules.push(new Rule({
            id: "R_SAFETY_SMOKE_FIRE",
            name: "Smoke Hazard Emergency Mitigation",
            priority: 100,
            category: "SAFETY",
            description: "Smoke detected -> Trigger audible alarm, activate exhaust fan, isolate non-essential power, arm fire suppression, turn AC OFF.",
            condition: (p) => p.smoke === true,
            action: (act, p) => {
                act.alarmState = "CRITICAL_ALARM";
                act.sprinklerState = "ACTIVE";
                act.ventilationState = "EMERGENCY_EXHAUST";
                act.powerGridMode = "EMERGENCY_ISOLATION";
                act.lightState = "EMERGENCY_AMBER";
                act.lightBrightness = 100;
                act.hvacMode = "OFF"; // Turn off recirculating AC to prevent oxygen fueling flame
                act.safetyOverride = true;
            }
        }));

        this.rules.push(new Rule({
            id: "R_SAFETY_EXTREME_TEMP",
            name: "Extreme Overheating Protection",
            priority: 90,
            category: "SAFETY",
            description: "Ambient temp > 45°C without smoke -> Thermal emergency protection warning.",
            condition: (p) => p.temperature >= 45 && !p.smoke,
            action: (act, p) => {
                act.alarmState = "WARNING";
                act.hvacMode = "COOLING_HIGH";
                act.hvacTargetTemp = 22.0;
                act.ventilationState = "NORMAL";
            }
        }));

        // TIER 2: COMFORT RULES (PRIORITY 50 - 70: WHEN OCCUPIED)
        this.rules.push(new Rule({
            id: "R_COMFORT_HIGH_TEMP",
            name: "High Temperature Cooling",
            priority: 65,
            category: "COMFORT",
            description: "Temp > 28°C with Occupancy -> Activate Cooling High mode.",
            condition: (p) => p.temperature > 28.0 && p.occupancy && !p.smoke,
            action: (act, p) => {
                if (p.temperature > 32.0) {
                    act.hvacMode = "COOLING_HIGH";
                    act.hvacTargetTemp = 22.0;
                } else {
                    act.hvacMode = "COOLING_MED";
                    act.hvacTargetTemp = 23.0;
                }
            }
        }));

        this.rules.push(new Rule({
            id: "R_COMFORT_MILD_WARM",
            name: "Mild Temperature Moderation",
            priority: 55,
            category: "COMFORT",
            description: "25°C < Temp <= 28°C with Occupancy -> Activate Moderate/Eco Cooling.",
            condition: (p) => p.temperature > 25.0 && p.temperature <= 28.0 && p.occupancy && !p.smoke,
            action: (act, p) => {
                act.hvacMode = "COOLING_ECO";
                act.hvacTargetTemp = 24.0;
            }
        }));

        this.rules.push(new Rule({
            id: "R_COMFORT_COLD_TEMP",
            name: "Low Temperature Heating",
            priority: 65,
            category: "COMFORT",
            description: "Temp < 18°C with Occupancy -> Activate Heating mode.",
            condition: (p) => p.temperature < 18.0 && p.occupancy && !p.smoke,
            action: (act, p) => {
                act.hvacMode = "HEATING";
                act.hvacTargetTemp = 22.0;
            }
        }));

        this.rules.push(new Rule({
            id: "R_COMFORT_LOW_LIGHT",
            name: "Low Light Illumination with Occupancy",
            priority: 60,
            category: "COMFORT",
            description: "Light < 300 Lux with Occupancy -> Switch smart lights ON.",
            condition: (p) => p.light < 300 && p.occupancy && !p.smoke,
            action: (act, p) => {
                if (p.light < 100) {
                    act.lightState = "FULL";
                    act.lightBrightness = 100;
                } else {
                    act.lightState = "NORMAL";
                    act.lightBrightness = 70;
                }
            }
        }));

        this.rules.push(new Rule({
            id: "R_COMFORT_AMPLE_LIGHT",
            name: "Daylight Harvesting (Natural Light Sufficient)",
            priority: 50,
            category: "COMFORT",
            description: "Light >= 500 Lux with Occupancy -> Turn off or dim artificial lights.",
            condition: (p) => p.light >= 500 && p.occupancy && !p.smoke,
            action: (act, p) => {
                act.lightState = "OFF";
                act.lightBrightness = 0;
            }
        }));

        // TIER 3: ENERGY SAVING RULES (PRIORITY 20 - 40: WHEN EMPTY)
        this.rules.push(new Rule({
            id: "R_ENERGY_EMPTY_ROOM",
            name: "Empty Room Energy Conservation Mode",
            priority: 40,
            category: "ENERGY",
            description: "Room is Unoccupied (Empty) -> Apply Energy-Saving mode (Lights OFF, HVAC Eco/Standby).",
            condition: (p) => !p.occupancy && !p.smoke,
            action: (act, p) => {
                act.lightState = "OFF";
                act.lightBrightness = 0;
                act.powerGridMode = "ECO_SAVER";
                act.ventilationState = "OFF";

                if (p.temperature > 34.0) {
                    act.hvacMode = "COOLING_ECO";
                    act.hvacTargetTemp = 28.0;
                } else {
                    act.hvacMode = "OFF";
                }
            }
        }));

        this.rules.push(new Rule({
            id: "R_DEFAULT_COMFORT_STANDBY",
            name: "Ideal Conditions Idle Standby",
            priority: 10,
            category: "ENERGY",
            description: "Occupied and conditions are already optimal -> Minimal power baseline.",
            condition: (p) => p.occupancy && p.temperature >= 20.0 && p.temperature <= 25.0 && p.light >= 300 && p.light < 500 && !p.smoke,
            action: (act, p) => {
                act.hvacMode = "OFF";
                act.lightState = "DIM_ECO";
                act.lightBrightness = 30;
                act.alarmState = "NORMAL";
            }
        }));
    }

    /**
     * Agent Perceive-Reason-Act Decision Cycle
     */
    decide(sensorData) {
        const percept = new SensorPercept(sensorData);
        const validation = percept.validate();

        this.lastPercept = percept;
        const candidateActuators = new ActuatorCommand();

        // 1. Condition Matching
        const triggeredRules = [];
        for (const rule of this.rules) {
            if (rule.condition(percept)) {
                triggeredRules.push(rule);
            }
        }

        // 2. Priority Sorting (Descending)
        triggeredRules.sort((a, b) => b.priority - a.priority);

        // 3. Conflict Resolution & Priority Preemption
        const executedRules = [];
        const conflictsResolved = [];

        const hasSmokeRule = triggeredRules.some(r => r.category === "SAFETY" && r.priority === 100);
        const hasComfortHighTemp = triggeredRules.some(r => r.id === "R_COMFORT_HIGH_TEMP");
        const hasEnergyEmpty = triggeredRules.some(r => r.id === "R_ENERGY_EMPTY_ROOM");

        let safetyConflictFound = false;

        if (hasSmokeRule && (hasComfortHighTemp || hasEnergyEmpty || percept.temperature > 28)) {
            safetyConflictFound = true;
            conflictsResolved.push({
                type: "CRITICAL_SAFETY_PREEMPTION",
                winnerRule: "Smoke Hazard Emergency Mitigation (Tier 1, Priority 100)",
                suppressedRule: "Comfort Cooling (Priority 65) & Energy Saving (Priority 40)",
                reason: "Absolute life-safety priority overrides all comfort cooling and energy conservation goals. HVAC forced OFF to avoid feeding fresh oxygen to flames."
            });
        }

        // Execute rules with preemption check
        for (const rule of triggeredRules) {
            if (candidateActuators.safetyOverride && rule.category !== "SAFETY") {
                continue; // Suppressed by safety tier preemption
            }
            rule.action(candidateActuators, percept);
            executedRules.push(rule);
        }

        // 4. Utility Evaluation
        const utility = UtilityCalculator.calculate(percept, candidateActuators);
        this.currentActuators = candidateActuators;

        // 5. Build Comprehensive Decision Record
        const decisionRecord = {
            id: "LOG-" + Date.now().toString().slice(-6),
            timestamp: new Date().toLocaleTimeString(),
            fullDate: new Date().toISOString(),
            percept: {
                temperature: Number(percept.temperature.toFixed(1)),
                light: percept.light,
                occupancy: percept.occupancy,
                occupantCount: percept.occupantCount,
                smoke: percept.smoke
            },
            validation,
            triggeredRulesCount: triggeredRules.length,
            executedRules: executedRules.map(r => ({
                id: r.id,
                name: r.name,
                priority: r.priority,
                category: r.category,
                description: r.description
            })),
            conflicts: conflictsResolved,
            actuators: { ...candidateActuators },
            utility: utility,
            summary: this.generateActionSummary(candidateActuators, executedRules, safetyConflictFound)
        };

        this.actionLog.unshift(decisionRecord);
        if (this.actionLog.length > 150) {
            this.actionLog.pop();
        }

        return decisionRecord;
    }

    generateActionSummary(act, executedRules, isConflict) {
        if (act.safetyOverride || act.alarmState === "CRITICAL_ALARM") {
            return `🚨 EMERGENCY: Smoke Hazard Detected! 95dB Siren sounding, Fire Sprinklers armed, Exhaust Fan ON, AC shut down.`;
        }
        if (isConflict) {
            return `⚠️ CONFLICT RESOLVED: Life-safety rule preempted comfort cooling and energy shutdown.`;
        }
        const actions = [];
        if (act.hvacMode !== "OFF") actions.push(`HVAC ${act.hvacMode.replace('_', ' ')} (${act.hvacTargetTemp}°C)`);
        else actions.push(`HVAC OFF`);

        if (act.lightState !== "OFF") actions.push(`Lights ${act.lightState} (${act.lightBrightness}%)`);
        else actions.push(`Lights OFF`);

        if (act.powerGridMode === "ECO_SAVER") actions.push(`Power ECO MODE`);

        return actions.join(" | ");
    }

    /**
     * Generate formatted Markdown string for "Copy Result" feature
     */
    generateMarkdownReport(decision) {
        const p = decision.percept;
        const a = decision.actuators;
        const u = decision.utility;

        return `### 🏠 Aegis AI Smart Home Agent - Deliberation Verdict
**Timestamp:** ${decision.timestamp} (${decision.id})
**Primary State:** ${a.safetyOverride ? '🚨 EMERGENCY HAZARD' : (p.occupancy ? '👤 OCCUPIED' : '🌱 VACANT')}

#### 📡 Sensor Percept Vector
- **Temperature:** ${p.temperature}°C
- **Illuminance:** ${p.light} Lux
- **Occupancy:** ${p.occupancy ? `Present (${p.occupantCount} person${p.occupantCount > 1 ? 's' : ''})` : 'Unoccupied'}
- **Smoke / Hazard:** ${p.smoke ? '🔥 DETECTED' : 'Clear'}

#### ⚙️ Actuator Dispatches
- **HVAC System:** ${a.hvacMode} (Target: ${a.hvacTargetTemp}°C)
- **Lighting:** ${a.lightState} (${a.lightBrightness}%)
- **Alarm / Siren:** ${a.alarmState}
- **Fire Sprinkler:** ${a.sprinklerState}
- **Ventilation Exhaust:** ${a.ventilationState}
- **Power Grid Profile:** ${a.powerGridMode} (Est. ${u.powerWatts}W)

#### 📊 Multi-Objective Utility Evaluation
- **Comfort Utility (Uc):** ${u.comfortScore}%
- **Energy Utility (Ue):** ${u.energyScore}%
- **Safety Utility (Us):** ${u.safetyScore}%
- **Overall Utility (U):** ${u.totalScore}%
*(Weights: Safety=${u.weights.safety}, Comfort=${u.weights.comfort}, Energy=${u.weights.energy})*

#### ⚖️ Rules & Conflict Resolution
${decision.conflicts.length > 0 
    ? `- ⚠️ **Conflict Preemption:** ${decision.conflicts[0].reason}` 
    : '- **Status:** All objectives harmonized without safety preemption.'}
- **Active Rules Executed:** ${decision.executedRules.map(r => `\`${r.name}\` (Pri: ${r.priority})`).join(', ')}`;
    }
}

// ==========================================
// 4. PREDEFINED EXAMPLE SCENARIOS (FOR "TRY EXAMPLE")
// ==========================================

const SAMPLE_SCENARIOS = [
    {
        id: "SC_HOT_SUMMER",
        name: "☀️ Midsummer Heatwave",
        tag: "Comfort Demand",
        description: "Occupied living room experiencing afternoon heat surge (35.5°C) and strong sunlight.",
        inputs: { temperature: 35.5, light: 820, occupancy: true, occupantCount: 2, smoke: false }
    },
    {
        id: "SC_NIGHT_WORK",
        name: "📖 Late Night Study / Reading",
        tag: "Lighting Optimization",
        description: "Occupant working late at night in a dark room (45 Lux). Agent must illuminate space.",
        inputs: { temperature: 23.0, light: 45, occupancy: true, occupantCount: 1, smoke: false }
    },
    {
        id: "SC_VACANT_DAY",
        name: "🌱 Empty House Eco-Mode",
        tag: "Energy Conservation",
        description: "Zero occupants during daytime. Agent cuts idle electricity and enters deep eco-saver mode.",
        inputs: { temperature: 26.5, light: 550, occupancy: false, occupantCount: 0, smoke: false }
    },
    {
        id: "SC_FIRE_EMERGENCY",
        name: "🔥 Kitchen Smoke Hazard",
        tag: "Safety Emergency",
        description: "Sudden smoke detection. Agent triggers 95dB alarm, sprinklers, exhaust, and isolates power.",
        inputs: { temperature: 33.0, light: 300, occupancy: true, occupantCount: 2, smoke: true }
    },
    {
        id: "SC_HEAT_FIRE_CONFLICT",
        name: "⚡ Extreme Heat + Smoke Conflict",
        tag: "Safety Preemption",
        description: "Extreme ambient heat (39°C) meets smoke emergency in an empty room. Safety overrides all.",
        inputs: { temperature: 39.0, light: 150, occupancy: false, occupantCount: 0, smoke: true }
    }
];

// ==========================================
// 5. PREDEFINED COLLEGE TEST CASES (BCS515B)
// ==========================================

const COLLEGE_TEST_CASES = [
    {
        id: "TC1",
        title: "Test Case 1: High Temperature -> Activate Cooling",
        category: "Comfort Optimization",
        description: "Monitors high ambient temperature (34°C) with room occupancy. The intelligent agent must activate cooling to restore comfort.",
        inputs: {
            temperature: 34.0,
            light: 450,
            occupancy: true,
            occupantCount: 2,
            smoke: false
        },
        expected: {
            hvacMode: ["COOLING_HIGH", "COOLING_MED"],
            alarmState: "NORMAL",
            safetyOverride: false
        },
        verify: (decision) => {
            const hvacOk = decision.actuators.hvacMode.includes("COOLING");
            return {
                passed: hvacOk,
                message: hvacOk 
                    ? `PASS: Cooling activated successfully (${decision.actuators.hvacMode}) to counter 34.0°C temperature.`
                    : `FAIL: Expected cooling mode, but HVAC is ${decision.actuators.hvacMode}`
            };
        }
    },
    {
        id: "TC2",
        title: "Test Case 2: Low Light with Occupancy -> Switch Lights ON",
        category: "Visual Comfort",
        description: "Monitors low ambient lighting (80 Lux) when an occupant is present in the room. The agent must switch the smart lighting ON.",
        inputs: {
            temperature: 23.5,
            light: 80,
            occupancy: true,
            occupantCount: 1,
            smoke: false
        },
        expected: {
            lightState: ["NORMAL", "FULL"],
            minBrightness: 50
        },
        verify: (decision) => {
            const lightOk = decision.actuators.lightState !== "OFF" && decision.actuators.lightBrightness >= 50;
            return {
                passed: lightOk,
                message: lightOk
                    ? `PASS: Smart lighting switched ON at ${decision.actuators.lightBrightness}% brightness to compensate for low light (80 Lux).`
                    : `FAIL: Expected lights ON (>=50%), but received ${decision.actuators.lightState} (${decision.actuators.lightBrightness}%)`
            };
        }
    },
    {
        id: "TC3",
        title: "Test Case 3: Empty Room -> Apply Energy-Saving Mode",
        category: "Energy Conservation",
        description: "Monitors room occupancy when zero occupants are present. The agent must apply energy-saving mode (turn off lights, set HVAC to standby/eco).",
        inputs: {
            temperature: 26.0,
            light: 400,
            occupancy: false,
            occupantCount: 0,
            smoke: false
        },
        expected: {
            lightState: "OFF",
            powerGridMode: "ECO_SAVER"
        },
        verify: (decision) => {
            const lightOff = decision.actuators.lightState === "OFF";
            const ecoMode = decision.actuators.powerGridMode === "ECO_SAVER";
            const passed = lightOff && ecoMode;
            return {
                passed,
                message: passed
                    ? `PASS: Energy-saving mode engaged: Lights turned OFF and Power grid set to ECO_SAVER.`
                    : `FAIL: Energy saving not fully applied. Light: ${decision.actuators.lightState}, Power: ${decision.actuators.powerGridMode}`
            };
        }
    },
    {
        id: "TC4",
        title: "Test Case 4: Smoke Detected -> Trigger Alert",
        category: "Life Safety",
        description: "Monitors critical safety sensor indicating smoke/fire detection. The agent must immediately trigger alarms, sprinklers, and emergency procedures.",
        inputs: {
            temperature: 30.0,
            light: 350,
            occupancy: true,
            occupantCount: 2,
            smoke: true
        },
        expected: {
            alarmState: "CRITICAL_ALARM",
            sprinklerState: "ACTIVE",
            ventilationState: "EMERGENCY_EXHAUST",
            safetyOverride: true
        },
        verify: (decision) => {
            const alarmOk = decision.actuators.alarmState === "CRITICAL_ALARM";
            const sprinklerOk = decision.actuators.sprinklerState === "ACTIVE";
            const exhaustOk = decision.actuators.ventilationState === "EMERGENCY_EXHAUST";
            const passed = alarmOk && sprinklerOk && exhaustOk;
            return {
                passed,
                message: passed
                    ? `PASS: Emergency alert triggered! Critical siren sound, fire sprinkler active, emergency exhaust ventilation operating.`
                    : `FAIL: Emergency safety measures incomplete. Alarm: ${decision.actuators.alarmState}, Sprinkler: ${decision.actuators.sprinklerState}`
            };
        }
    },
    {
        id: "TC5",
        title: "Test Case 5: Conflicting Rules -> Apply Safety Priority",
        category: "Priority Arbitration",
        description: "Simulates conflicting sensor states: High temperature (wants AC cooling) + Empty room (wants all devices OFF) + Smoke detected (demands immediate fire isolation & emergency protocols). The agent must enforce Safety Priority (Priority 100 > Priority 65 > Priority 40).",
        inputs: {
            temperature: 38.5,
            light: 150,
            occupancy: false,
            occupantCount: 0,
            smoke: true
        },
        expected: {
            priorityWinner: "SAFETY",
            alarmState: "CRITICAL_ALARM",
            hvacMode: "OFF",
            safetyOverride: true
        },
        verify: (decision) => {
            const safetyActive = decision.actuators.safetyOverride === true && decision.actuators.alarmState === "CRITICAL_ALARM";
            const hvacSafe = decision.actuators.hvacMode === "OFF";
            const passed = safetyActive && hvacSafe;
            return {
                passed,
                message: passed
                    ? `PASS: Safety priority applied successfully! Fire emergency preempted 38.5°C cooling demand and empty room shutdown. AC is safely OFF.`
                    : `FAIL: Priority arbitration failed. Safety override: ${decision.actuators.safetyOverride}, HVAC: ${decision.actuators.hvacMode}`
            };
        }
    }
];

// Global window exposure
if (typeof window !== "undefined") {
    window.SmartHomeAgent = SmartHomeAgent;
    window.SensorPercept = SensorPercept;
    window.UtilityCalculator = UtilityCalculator;
    window.COLLEGE_TEST_CASES = COLLEGE_TEST_CASES;
    window.SAMPLE_SCENARIOS = SAMPLE_SCENARIOS;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { SmartHomeAgent, SensorPercept, UtilityCalculator, COLLEGE_TEST_CASES, SAMPLE_SCENARIOS };
}
