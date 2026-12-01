import { describe, expect, it } from "vitest";
import type { ActionSpec } from "./types.js";
import { validateCommand } from "./validate.js";

const actions: ActionSpec[] = [
  {
    name: "drive",
    label: "Drive",
    description: "Move the base",
    mode: "direct",
    params: [
      { name: "linear", type: "number", required: true, description: "m/s", min: -1, max: 1 },
      { name: "gear", type: "enum", required: false, description: "gear", options: ["eco", "sport"] },
    ],
  },
];

describe("validateCommand", () => {
  it("accepts_a_valid_command", () => {
    expect(validateCommand({ action: "drive", params: { linear: 0.5 } }, actions)).toEqual([]);
  });

  it("rejects_unknown_action", () => {
    expect(validateCommand({ action: "fly", params: {} }, actions)).toHaveLength(1);
  });

  it("rejects_out_of_range_number", () => {
    expect(validateCommand({ action: "drive", params: { linear: 3 } }, actions)[0]).toMatch(/<= 1/);
  });

  it("rejects_missing_required_and_unexpected_params", () => {
    const problems = validateCommand({ action: "drive", params: { speed: 1 } }, actions);
    expect(problems).toHaveLength(2);
  });

  it("rejects_enum_value_outside_options", () => {
    const problems = validateCommand({ action: "drive", params: { linear: 0, gear: "warp" } }, actions);
    expect(problems[0]).toMatch(/one of/);
  });
});
