import type { CulturePreferences, GateConfigMap } from "./types";

export const DEFAULT_GATE_CONFIG: GateConfigMap = {
  location: { enabled: true, mode: "warning", values: {} },
  seniority: { enabled: true, mode: "hard_reject", values: {} },
  roleType: { enabled: true, mode: "hard_reject", values: {} },
  professionalExperience: {
    enabled: true,
    mode: "hard_reject",
    values: {},
  },
  language: { enabled: true, mode: "hard_reject", values: {} },
};

export const DEFAULT_CULTURE_PREFERENCES: CulturePreferences = {
  smallTeam: true,
  meaningfulImpact: true,
  responsibilityOwnership: true,
  productionMaintenance: true,
  collaboration: true,
  autonomy: true,
  clearCommunication: true,
  weights: {
    smallTeam: 1,
    meaningfulImpact: 1,
    responsibilityOwnership: 1,
    productionMaintenance: 1,
    collaboration: 1,
    autonomy: 1,
    clearCommunication: 1,
  },
};

export function emptyGateConfigMap(): GateConfigMap {
  return JSON.parse(JSON.stringify(DEFAULT_GATE_CONFIG));
}
