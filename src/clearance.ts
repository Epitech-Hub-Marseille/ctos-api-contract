import type { ClearanceMatch, OrgUnit } from "./types.js";

export interface Requirement {
  /** The unit that asks for it: the one looked at, or one above it. */
  from: OrgUnit;
  levelIds: string[];
  match: ClearanceMatch;
}

/**
 * What it takes to see inside a unit. Its own levels win; without any it takes what the nearest unit
 * above asks for, unless it was opened to everyone on purpose.
 */
export function requirementOf(unit: OrgUnit, units: OrgUnit[]): Requirement | undefined {
  const visited = new Set<string>();
  let current: OrgUnit | undefined = unit;
  while (current && !visited.has(current.id)) {
    if (current.requiredLevelIds?.length) {
      return { from: current, levelIds: current.requiredLevelIds, match: current.requiredLevelMatch ?? "any" };
    }
    if (current.isOpenToAll) return undefined;
    visited.add(current.id);
    const parentId: string | undefined = current.parentId;
    current = units.find((candidate) => candidate.id === parentId);
  }
  return undefined;
}
