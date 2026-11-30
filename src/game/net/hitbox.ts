/**
 * Áreas de impacto del PvP (servidor de salas). Puras y probadas en hitbox.test.ts.
 * - El cuerpo es un cilindro (radio BODY_R, alto BODY_H), no un punto: el golpe cuenta si toca el borde.
 * - Los disparos se comprueban como segmento (posición anterior → actual): a gran velocidad no atraviesan.
 * - Compensación de retardo: cada jugador guarda sus últimas posiciones; el atacante acierta si da a la
 *   posición actual o a la que veía en su pantalla (hasta REWIND s atrás).
 */
export const PVP_HITBOX = { bodyR: 0.3, bodyH: 1.1, rewind: 0.12, keep: 0.4 } as const;

export interface BodyPos { x: number; y: number; z: number }

/** ¿El golpe cuerpo a cuerpo desde (ax,ay,az) mirando a `ang` alcanza el cuerpo en `t`? */
export function meleeHitsBody(ax: number, ay: number, az: number, ang: number, reach: number, halfCone: number, t: BodyPos): boolean {
  const dx = t.x - ax, dy = t.y - ay, d = Math.hypot(dx, dy);
  if (d - PVP_HITBOX.bodyR > reach) return false;
  if (t.z > az + 1.2 || t.z + PVP_HITBOX.bodyH < az - 0.1) return false;
  if (d <= PVP_HITBOX.bodyR) return true;
  const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - ang), Math.cos(Math.atan2(dy, dx) - ang)));
  // el ancho angular del cuerpo amplía el cono: rozar el hombro también cuenta
  return off <= halfCone + Math.asin(Math.min(1, PVP_HITBOX.bodyR / d));
}

/** ¿El segmento del disparo (x0..x1) toca el cilindro del cuerpo? `size` = radio del proyectil. */
export function shotHitsBody(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, size: number, t: BodyPos): boolean {
  const sx = x1 - x0, sy = y1 - y0, l2 = sx * sx + sy * sy;
  const k = l2 > 1e-9 ? Math.max(0, Math.min(1, ((t.x - x0) * sx + (t.y - y0) * sy) / l2)) : 0;
  const cx = x0 + sx * k, cy = y0 + sy * k, cz = z0 + (z1 - z0) * k;
  if (Math.hypot(cx - t.x, cy - t.y) > PVP_HITBOX.bodyR + size) return false;
  return cz >= t.z - size && cz <= t.z + PVP_HITBOX.bodyH + size;
}

/** Historial corto de posiciones para la compensación de retardo. */
export class PosHistory {
  private s: { t: number; x: number; y: number; z: number }[] = [];
  push(t: number, x: number, y: number, z: number) {
    if (![t, x, y, z].every(Number.isFinite)) return;
    this.s.push({ t, x, y, z });
    while (this.s.length > 2 && this.s[0]!.t < t - PVP_HITBOX.keep) this.s.shift();
  }
  /** Posición en el instante `t` (interpolada); null si no hay datos. */
  at(t: number): BodyPos | null {
    const s = this.s; if (!s.length) return null;
    if (t <= s[0]!.t) return s[0]!;
    for (let i = s.length - 1; i > 0; i--) {
      const a = s[i - 1]!, b = s[i]!;
      if (t >= a.t && t <= b.t) { const k = (t - a.t) / Math.max(1e-6, b.t - a.t); return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k }; }
    }
    return s[s.length - 1]!;
  }
}
