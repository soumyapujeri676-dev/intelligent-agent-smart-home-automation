#!/usr/bin/env python3
"""
Course: Artificial Intelligence (BCS515B)
Project Title: Intelligent Agent for Smart Home Automation
Student Level: 3rd Year Computer Science Engineering

Features:
- PEAS Framework implementation
- Rule-based decision logic
- Multi-attribute Utility function calculation (Comfort, Energy, Safety)
- Priority-based conflict resolution (Safety Preemption)
- Automated runner for all 5 University Test Cases
- Zero external dependencies (uses standard Python library only)
"""

import sys
import time
from datetime import datetime
from dataclasses import dataclass
from typing import List, Dict, Any, Optional

# ANSI Color Codes for terminal output
GREEN = "\033[92m"
YELLOW = "\033[93m"
RED = "\033[91m"
BLUE = "\033[94m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"


# =====================================================================
# 1. PERCEPT & ACTUATOR MODELS
# =====================================================================

@dataclass
class SensorPercept:
    """Represents the raw sensor readings perceived by the agent."""
    temperature: float    # in Celsius (°C)
    light: int            # in Lux (0 - 1000)
    occupancy: bool       # True if occupant present, False otherwise
    occupant_count: int   # Number of detected people
    smoke: bool           # True if smoke / fire hazard detected
    timestamp: str = ""

    def __post_init__(self):
        if not self.timestamp:
            self.timestamp = datetime.now().strftime("%H:%M:%S")
        # Consistency correction
        if self.occupancy and self.occupant_count <= 0:
            self.occupant_count = 1
        elif not self.occupancy and self.occupant_count > 0:
            self.occupancy = True


@dataclass
class ActuatorCommand:
    """Represents the output actions sent to home actuators."""
    hvac_mode: str = "OFF"             # OFF, COOLING_HIGH, COOLING_MED, COOLING_ECO, HEATING
    hvac_target_temp: float = 23.0     # Target temperature in °C
    light_state: str = "OFF"           # OFF, NORMAL, FULL, EMERGENCY_AMBER
    light_brightness: int = 0          # 0 - 100%
    alarm_state: str = "NORMAL"        # NORMAL, WARNING, CRITICAL_ALARM
    sprinkler_state: str = "OFF"       # OFF, ACTIVE
    ventilation_state: str = "OFF"     # OFF, NORMAL, EMERGENCY_EXHAUST
    power_grid_mode: str = "NORMAL"    # NORMAL, ECO_SAVER, EMERGENCY_ISOLATION
    safety_override: bool = False      # True when emergency tier locks out lower tiers


# =====================================================================
# 2. UTILITY FUNCTION CALCULATOR
# =====================================================================

class UtilityCalculator:
    """
    Computes quantitative utility scores U ∈ [0, 100]:
    - U_comfort : Measures thermal and lighting satisfaction for occupants
    - U_energy  : Measures power conservation (penalizes waste)
    - U_safety  : Measures hazard mitigation
    - U_total   = w_s * U_s + w_c * U_c + w_e * U_e
    """

    @staticmethod
    def calculate(percept: SensorPercept, actuator: ActuatorCommand) -> Dict[str, Any]:
        # 1. Comfort Utility (U_c)
        if percept.occupancy:
            temp_diff = abs(percept.temperature - 23.0)
            temp_penalty = min(60.0, temp_diff * 6.0)
            
            light_penalty = 0.0
            if percept.light < 300:
                light_penalty = min(40.0, ((300 - percept.light) / 300.0) * 40.0)
            elif percept.light > 750:
                light_penalty = min(20.0, ((percept.light - 750) / 250.0) * 20.0)

            u_comfort = max(0.0, 100.0 - (temp_penalty + light_penalty))
        else:
            u_comfort = 100.0  # Empty room has zero comfort dissatisfaction

        # 2. Energy Efficiency Utility (U_e)
        power_watts = 5.0  # Standby load
        if actuator.hvac_mode == "COOLING_HIGH":
            power_watts += 2000.0
        elif actuator.hvac_mode == "COOLING_MED":
            power_watts += 1400.0
        elif actuator.hvac_mode == "COOLING_ECO":
            power_watts += 800.0
        elif actuator.hvac_mode == "HEATING":
            power_watts += 1800.0

        power_watts += (actuator.light_brightness / 100.0) * 120.0
        if actuator.ventilation_state == "EMERGENCY_EXHAUST":
            power_watts += 300.0
        if actuator.alarm_state == "CRITICAL_ALARM":
            power_watts += 50.0

        max_power = 2600.0
        u_energy = max(0.0, 100.0 - (power_watts / max_power) * 100.0)
        if not percept.occupancy and (actuator.light_state != "OFF" or "HIGH" in actuator.hvac_mode):
            u_energy = max(0.0, u_energy - 40.0)  # Heavy penalty for wasting power in empty room

        # 3. Safety Utility (U_s)
        if percept.smoke:
            if actuator.alarm_state == "CRITICAL_ALARM" and actuator.ventilation_state == "EMERGENCY_EXHAUST":
                u_safety = 85.0  # Active mitigation engaged
            else:
                u_safety = 0.0   # Catastrophic failure to respond
        else:
            u_safety = 100.0     # Hazard-free state

        # Dynamic weights based on environment state
        if percept.smoke:
            weights = {"safety": 0.90, "comfort": 0.05, "energy": 0.05}
        elif not percept.occupancy:
            weights = {"safety": 0.20, "comfort": 0.10, "energy": 0.70}
        else:
            weights = {"safety": 0.20, "comfort": 0.50, "energy": 0.30}

        u_total = (weights["safety"] * u_safety) + (weights["comfort"] * u_comfort) + (weights["energy"] * u_energy)

        return {
            "comfort": round(u_comfort, 1),
            "energy": round(u_energy, 1),
            "safety": round(u_safety, 1),
            "total": round(u_total, 1),
            "power_watts": round(power_watts, 1),
            "weights": weights
        }


# =====================================================================
# 3. CONDITION-ACTION RULES & PRIORITY ENGINE
# =====================================================================

class Rule:
    def __init__(self, rule_id: str, name: str, priority: int, category: str, description: str, condition_fn, action_fn):
        self.rule_id = rule_id
        self.name = name
        self.priority = priority    # 100 = Emergency, 60 = Comfort, 40 = Energy, 10 = Baseline
        self.category = category    # SAFETY, COMFORT, ENERGY
        self.description = description
        self.condition_fn = condition_fn
        self.action_fn = action_fn


class SmartHomeAgent:
    """
    Intelligent Agent combining Rule-Based Condition Matching with 
    Priority-Based Conflict Arbitration and Utility Evaluation.
    """

    def __init__(self):
        self.agent_name = "SmartHomeAgent-BCS515B"
        self.rules: List[Rule] = []
        self._init_rules()

    def _init_rules(self):
        # --- TIER 1: SAFETY RULES (PRIORITY 100) ---
        self.rules.append(Rule(
            rule_id="R_SAFETY_SMOKE",
            name="Smoke Hazard Emergency Mitigation",
            priority=100,
            category="SAFETY",
            description="Smoke detected -> Sound alarm, engage sprinkler, exhaust air, isolate power.",
            condition_fn=lambda p: p.smoke is True,
            action_fn=self._action_smoke_hazard
        ))

        # --- TIER 2: COMFORT RULES (PRIORITY 50 - 65: WHEN OCCUPIED) ---
        self.rules.append(Rule(
            rule_id="R_COMFORT_HIGH_TEMP",
            name="High Temperature Cooling",
            priority=65,
            category="COMFORT",
            description="Temp > 28°C with Occupancy -> Activate Cooling High mode.",
            condition_fn=lambda p: p.temperature > 28.0 and p.occupancy and not p.smoke,
            action_fn=lambda act, p: setattr(act, 'hvac_mode', "COOLING_HIGH" if p.temperature > 32.0 else "COOLING_MED")
        ))

        self.rules.append(Rule(
            rule_id="R_COMFORT_LOW_LIGHT",
            name="Low Light Illumination with Occupancy",
            priority=60,
            category="COMFORT",
            description="Light < 300 Lux with Occupancy -> Turn smart lighting ON.",
            condition_fn=lambda p: p.light < 300 and p.occupancy and not p.smoke,
            action_fn=self._action_low_light
        ))

        # --- TIER 3: ENERGY CONSERVATION (PRIORITY 40: WHEN EMPTY) ---
        self.rules.append(Rule(
            rule_id="R_ENERGY_EMPTY_ROOM",
            name="Empty Room Energy-Saving Mode",
            priority=40,
            category="ENERGY",
            description="Empty Room -> Turn lights OFF, set HVAC to Standby/Eco Saver.",
            condition_fn=lambda p: not p.occupancy and not p.smoke,
            action_fn=self._action_empty_room
        ))

    @staticmethod
    def _action_smoke_hazard(act: ActuatorCommand, p: SensorPercept):
        act.alarm_state = "CRITICAL_ALARM"
        act.sprinkler_state = "ACTIVE"
        act.ventilation_state = "EMERGENCY_EXHAUST"
        act.power_grid_mode = "EMERGENCY_ISOLATION"
        act.light_state = "EMERGENCY_AMBER"
        act.light_brightness = 100
        act.hvac_mode = "OFF"  # Critical: Prevent fan circulating oxygen into fire!
        act.safety_override = True

    @staticmethod
    def _action_low_light(act: ActuatorCommand, p: SensorPercept):
        if p.light < 100:
            act.light_state = "FULL"
            act.light_brightness = 100
        else:
            act.light_state = "NORMAL"
            act.light_brightness = 70

    @staticmethod
    def _action_empty_room(act: ActuatorCommand, p: SensorPercept):
        act.light_state = "OFF"
        act.light_brightness = 0
        act.power_grid_mode = "ECO_SAVER"
        act.ventilation_state = "OFF"
        if p.temperature > 34.0:
            act.hvac_mode = "COOLING_ECO"
            act.hvac_target_temp = 28.0
        else:
            act.hvac_mode = "OFF"

    def decide(self, percept: SensorPercept) -> Dict[str, Any]:
        """
        Perceive-Reason-Act Decision Cycle:
        1. Evaluate candidate rules matching percept conditions.
        2. Sort candidate rules by priority (highest first).
        3. Arbitrate conflicts: Safety rules lock out comfort/energy actions.
        4. Calculate utility metrics.
        5. Return structured decision log.
        """
        candidate_actuators = ActuatorCommand()

        # Step 1: Match Condition-Action rules
        matched_rules = [r for r in self.rules if r.condition_fn(percept)]

        # Step 2: Sort by priority descending
        matched_rules.sort(key=lambda r: r.priority, reverse=True)

        executed_rules = []
        conflict_detected = False
        conflict_msg = ""

        # Step 3: Conflict detection (College Test Case 5)
        has_smoke = any(r.category == "SAFETY" for r in matched_rules)
        if has_smoke and (percept.temperature > 28.0 or not percept.occupancy):
            conflict_detected = True
            conflict_msg = "Safety Preemption: Fire alarm overrides cooling demand and energy savings."

        # Step 4: Execute rules in priority order
        for rule in matched_rules:
            if candidate_actuators.safety_override and rule.category != "SAFETY":
                # Lower tier rules suppressed by emergency lock
                continue
            rule.action_fn(candidate_actuators, percept)
            executed_rules.append(rule)

        # Step 5: Utility Calculation
        utility = UtilityCalculator.calculate(percept, candidate_actuators)

        return {
            "percept": percept,
            "actuators": candidate_actuators,
            "utility": utility,
            "executed_rules": executed_rules,
            "conflict_detected": conflict_detected,
            "conflict_msg": conflict_msg
        }


# =====================================================================
# 4. UNIVERSITY TEST CASES (BCS515B)
# =====================================================================

TEST_CASES = [
    {
        "id": "TC1",
        "title": "High Temperature -> Activate Cooling",
        "percept": SensorPercept(temperature=34.0, light=450, occupancy=True, occupant_count=2, smoke=False),
        "expected_check": lambda d: "COOLING" in d["actuators"].hvac_mode,
        "desc": "Room is occupied at 34.0°C. Agent must activate cooling."
    },
    {
        "id": "TC2",
        "title": "Low Light with Occupancy -> Switch Lights ON",
        "percept": SensorPercept(temperature=23.5, light=80, occupancy=True, occupant_count=1, smoke=False),
        "expected_check": lambda d: d["actuators"].light_state != "OFF" and d["actuators"].light_brightness >= 50,
        "desc": "Room is occupied with dim lighting (80 Lux). Agent must switch lights ON."
    },
    {
        "id": "TC3",
        "title": "Empty Room -> Apply Energy-Saving Mode",
        "percept": SensorPercept(temperature=26.0, light=400, occupancy=False, occupant_count=0, smoke=False),
        "expected_check": lambda d: d["actuators"].light_state == "OFF" and d["actuators"].power_grid_mode == "ECO_SAVER",
        "desc": "Room is vacant. Agent must turn lights OFF and set power grid to ECO_SAVER."
    },
    {
        "id": "TC4",
        "title": "Smoke Detected -> Trigger Alert",
        "percept": SensorPercept(temperature=30.0, light=350, occupancy=True, occupant_count=2, smoke=True),
        "expected_check": lambda d: d["actuators"].alarm_state == "CRITICAL_ALARM" and d["actuators"].sprinkler_state == "ACTIVE",
        "desc": "Smoke hazard detected. Agent must sound critical alarm and activate fire sprinklers."
    },
    {
        "id": "TC5",
        "title": "Conflicting Rules -> Apply Safety Priority",
        "percept": SensorPercept(temperature=38.5, light=150, occupancy=False, occupant_count=0, smoke=True),
        "expected_check": lambda d: d["actuators"].safety_override is True and d["actuators"].hvac_mode == "OFF",
        "desc": "Extreme temp (38.5°C) + Empty room + Smoke hazard. Agent must enforce Safety Priority (HVAC OFF, Alarm ACTIVE)."
    }
]


def run_college_tests():
    agent = SmartHomeAgent()
    print(f"\n{BOLD}{CYAN}======================================================================{RESET}")
    print(f"{BOLD}{CYAN}   COLLEGE OF ENGINEERING - COURSE BCS515B: ARTIFICIAL INTELLIGENCE   {RESET}")
    print(f"{BOLD}{CYAN}   AUTOMATED TEST RUNNER: SMART HOME INTELLIGENT AGENT               {RESET}")
    print(f"{BOLD}{CYAN}======================================================================{RESET}\n")

    total_passed = 0

    for idx, tc in enumerate(TEST_CASES, start=1):
        print(f"{BOLD}Test Case {idx}: {tc['title']}{RESET}")
        print(f"  Description: {tc['desc']}")
        p = tc["percept"]
        print(f"  Percept Vector: [Temp={p.temperature}°C, Light={p.light}Lx, Occupancy={p.occupancy}, Smoke={p.smoke}]")

        decision = agent.decide(p)
        act = decision["actuators"]
        u = decision["utility"]
        passed = tc["expected_check"](decision)

        if passed:
            total_passed += 1
            status_badge = f"{GREEN}[PASSED ✓]{RESET}"
        else:
            status_badge = f"{RED}[FAILED ✗]{RESET}"

        print(f"  Executed Actions: HVAC={act.hvac_mode}, Lights={act.light_state}({act.light_brightness}%), Alarm={act.alarm_state}, Sprinkler={act.sprinkler_state}")
        print(f"  Utility Metrics: Comfort={u['comfort']}%, Energy={u['energy']}%, Safety={u['safety']}%, Total={u['total']}%")
        if decision["conflict_detected"]:
            print(f"  {YELLOW}Conflict Arbitration: {decision['conflict_msg']}{RESET}")
        print(f"  Status: {status_badge}\n")

    print(f"{BOLD}----------------------------------------------------------------------{RESET}")
    print(f"Summary: {GREEN if total_passed == 5 else RED}{total_passed}/5 Test Cases Passed Successfully{RESET}")
    print(f"{BOLD}----------------------------------------------------------------------{RESET}\n")


if __name__ == "__main__":
    run_college_tests()
