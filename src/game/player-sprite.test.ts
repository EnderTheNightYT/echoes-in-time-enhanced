import { describe, expect, it } from "vitest";
import { atlasCell, bodyFacing, meleePose, pickAction, smoothMotion, spriteDir, spriteMotion } from "./player-sprite";

const base = { speed: 0, sprinting: false, dashing: false, crouching: false, sliding: false, swinging: false, heavy: false, ranged: false, aiming: false };
describe("player sprite", () => {
  it("back to camera is N, facing camera is S, screen-right is E", () => {
    expect(spriteDir(1, 1)).toBe("N"); expect(spriteDir(1 + Math.PI, 1)).toBe("S");
    expect(spriteDir(Math.PI / 2, 0)).toBe("E"); expect(spriteDir(-Math.PI / 4, 0)).toBe("NW");
  });
  it("picks the 7 actions", () => {
    expect(pickAction(base)).toBe("idle");
    expect(pickAction({ ...base, speed: 2 })).toBe("walk");
    expect(pickAction({ ...base, speed: 2, dashing: true })).toBe("run");
    expect(pickAction({ ...base, crouching: true })).toBe("crouch");
    expect(pickAction({ ...base, ranged: true, aiming: true })).toBe("shoot");
    expect(pickAction({ ...base, swinging: true })).toBe("melee_light");
    expect(pickAction({ ...base, swinging: true, heavy: true })).toBe("melee_heavy");
  });
  it("walking faces movement, shooting faces the aim", () => {
    expect(bodyFacing(0, 0, 2, "walk")).toBeCloseTo(Math.PI / 2);
    expect(bodyFacing(0, 0, 2, "shoot")).toBe(0);
  });
  it("walk cycles step A, rest pose, step B, rest pose", () => {
    const rows = [0, 1, 2, 3].map(i => atlasCell("walk", "S", (i + .5) / 7, 2.2).row);
    expect(rows).toEqual([1, 0, 2, 0]);
  });
  it("breathing is barely perceptible", () => {
    for (let t = 0; t < 4; t += .3) { const m = spriteMotion(t, 0, 0, 0); expect(Math.abs(m.scaleY - 1)).toBeLessThanOrEqual(.0151); expect(Math.abs(m.sway)).toBe(0); }
  });
});

describe("mirrored frames", () => {
  it("run alternates the facing cell with the flipped opposite-side cell", () => {
    const a = atlasCell("run", "E", 0), b = atlasCell("run", "E", 0.12);
    expect([a.col, a.flip]).toEqual([2, false]);
    expect([b.col, b.flip]).toEqual([6, true]);
  });
  it("N/S mirror onto themselves; idle never flips", () => {
    expect(atlasCell("run", "S", 0.1).col).toBe(4);
    expect([0, .3, .6].some(t => atlasCell("idle", "E", t).flip)).toBe(false);
  });
});

describe("motion per action", () => {
  it("melee winds up back, lunges forward, then settles", () => {
    expect(meleePose(.2, false).lean).toBeLessThan(0);
    expect(meleePose(.5, false).lean).toBeGreaterThan(0);
    expect(Math.abs(meleePose(1, false).lean)).toBeLessThan(.001);
    expect(meleePose(.5, true).lean).toBeGreaterThan(meleePose(.5, false).lean);
  });
  it("jump stretches going up and landing squashes", () => {
    expect(spriteMotion(0, 0, 0, 0, { action: "jump", vz: 6 }).scaleY).toBeGreaterThan(1.03);
    expect(spriteMotion(0, 0, 0, 0, { action: "idle", sinceLand: .02 }).scaleY).toBeLessThan(.92);
    expect(spriteMotion(0, 0, 0, 0, { action: "idle", sinceLand: .5 }).scaleY).toBeCloseTo(1, 1);
  });
  it("motion stays within the canvas margin", () => {
    for (const action of ["run", "shoot", "melee_heavy", "slide", "smash", "jump"] as const)
      for (let sw = 0; sw <= 1; sw += .1) { const m = spriteMotion(1, 5, 5, 0, { action, swing: sw, vz: 8, side: 1 }); expect(Math.abs(m.tiltX)).toBeLessThanOrEqual(.38); expect(Math.abs(m.sway)).toBeLessThanOrEqual(.2); }
  });
  it("smoothing blends and is idempotent within one instant", () => {
    const a = smoothMotion(undefined, spriteMotion(0, 0, 0, 0), 0), b = smoothMotion(a, spriteMotion(.05, 0, 0, 0, { action: "smash" }), .05);
    expect(b.m.tiltX).toBeGreaterThan(0); expect(b.m.tiltX).toBeLessThan(.22);
    expect(smoothMotion(b, spriteMotion(.05, 0, 0, 0), .05)).toBe(b);
  });
});
