import type { ActionSpec, CommandRequest, ParamSpec, ParamValue } from "./types.js";

/**
 * Checks a command against the actions a device advertises.
 * Returns a list of problems, empty when the command is valid.
 */
export function validateCommand(command: CommandRequest, actions: ActionSpec[]): string[] {
  const action = actions.find((candidate) => candidate.name === command.action);
  if (!action) {
    return [`Unknown action "${command.action}"`];
  }

  const problems: string[] = [];
  for (const spec of action.params) {
    const value = command.params[spec.name];
    if (value === undefined) {
      if (spec.required) problems.push(`Missing parameter "${spec.name}"`);
      continue;
    }
    const problem = checkParam(spec, value);
    if (problem) problems.push(problem);
  }

  const knownNames = new Set(action.params.map((spec) => spec.name));
  for (const name of Object.keys(command.params)) {
    if (!knownNames.has(name)) problems.push(`Unexpected parameter "${name}"`);
  }
  return problems;
}

function checkParam(spec: ParamSpec, value: ParamValue): string | null {
  switch (spec.type) {
    case "number":
      if (typeof value !== "number" || Number.isNaN(value)) return `"${spec.name}" must be a number`;
      if (spec.min !== undefined && value < spec.min) return `"${spec.name}" must be >= ${spec.min}`;
      if (spec.max !== undefined && value > spec.max) return `"${spec.name}" must be <= ${spec.max}`;
      return null;
    case "boolean":
      return typeof value === "boolean" ? null : `"${spec.name}" must be a boolean`;
    case "string":
      return typeof value === "string" ? null : `"${spec.name}" must be a string`;
    case "enum":
      return typeof value === "string" && spec.options?.includes(value)
        ? null
        : `"${spec.name}" must be one of: ${spec.options?.join(", ")}`;
  }
}
