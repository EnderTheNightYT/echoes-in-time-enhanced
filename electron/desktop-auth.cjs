const { randomBytes, createDecipheriv, timingSafeEqual } = require('node:crypto');
const TTL = 5 * 60 * 1000;
function publicOrigin(raw) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')) throw new Error('Usa la dirección HTTPS del juego publicado, sin rutas.');
  return u.origin;
}
function createAttempt(origin, port, now = Date.now()) {
  const key = randomBytes(32), state = randomBytes(32).toString('base64url');
  return { key, state, expires: now + TTL, used: false, url: `${publicOrigin(origin)}/desktop-login#${new URLSearchParams({ key: key.toString('base64url'), state, port: String(port) })}` };
}
function acceptSession(attempt, state, raw, now = Date.now()) {
  if (!attempt || attempt.used || now > attempt.expires || typeof state !== 'string' || state.length !== attempt.state.length || !timingSafeEqual(Buffer.from(state), Buffer.from(attempt.state))) throw new Error('La solicitud venció o no pertenece a este juego.');
  if (typeof raw !== 'string' || raw.length > 16000) throw new Error('Respuesta inválida.');
  const packet = JSON.parse(raw), iv = Buffer.from(packet.iv, 'base64url'), body = Buffer.from(packet.data, 'base64url');
  if (iv.length !== 12 || body.length < 17) throw new Error('Respuesta inválida.');
  const decipher = createDecipheriv('aes-256-gcm', attempt.key, iv);
  decipher.setAAD(Buffer.from(state)); decipher.setAuthTag(body.subarray(-16));
  const session = JSON.parse(Buffer.concat([decipher.update(body.subarray(0,-16)),decipher.final()]).toString('utf8'));
  if (typeof session.access_token !== 'string' || typeof session.refresh_token !== 'string' || !session.access_token || !session.refresh_token) throw new Error('Sesión inválida.');
  attempt.used = true; attempt.key.fill(0);
  return { access_token: session.access_token, refresh_token: session.refresh_token };
}
module.exports = { TTL, publicOrigin, createAttempt, acceptSession };
