import { describe, expect, it } from "vitest";
import { meleeHitsBody, shotHitsBody, PosHistory, PVP_HITBOX } from "./hitbox";

describe("PvP hitboxes", () => {
  it("melee touching the body edge counts, beyond reach + body does not", () => {
    expect(meleeHitsBody(0, 0, 0, 0, 1.6, .75, { x: 1.6 + PVP_HITBOX.bodyR - .01, y: 0, z: 0 })).toBe(true);
    expect(meleeHitsBody(0, 0, 0, 0, 1.6, .75, { x: 1.6 + PVP_HITBOX.bodyR + .05, y: 0, z: 0 })).toBe(false);
  });
  it("melee grazing the shoulder just outside the cone counts; behind does not", () => {
    const d = 1, a = .75 + .2; // centro fuera del cono, hombro dentro
    expect(meleeHitsBody(0, 0, 0, 0, 1.6, .75, { x: Math.cos(a) * d, y: Math.sin(a) * d, z: 0 })).toBe(true);
    expect(meleeHitsBody(0, 0, 0, 0, 1.6, .75, { x: -1, y: 0, z: 0 })).toBe(false);
  });
  it("fast shots cannot tunnel through a body between ticks", () => {
    expect(shotHitsBody(-2, 0, .6, 2, 0, .6, .05, { x: 0, y: 0, z: 0 })).toBe(true);
    expect(shotHitsBody(-2, 1, .6, 2, 1, .6, .05, { x: 0, y: 0, z: 0 })).toBe(false);
    expect(shotHitsBody(-2, 0, 2, 2, 0, 2, .05, { x: 0, y: 0, z: 0 })).toBe(false); // por encima de la cabeza
  });
  it("history returns the interpolated past position for lag compensation", () => {
    const h = new PosHistory(); h.push(0, 0, 0, 0); h.push(.1, 1, 0, 0);
    expect(h.at(.05)?.x).toBeCloseTo(.5);
  });
});
