/** Adapted from ABERRANT DREAMS final.fsh: display-space shoulder and split toning.
 * No Minecraft uniforms, lens warping, extra texture reads or additional render passes. */
export const DREAM_GLSL = `
vec3 dreamLook(vec3 c){
  c=max(c,vec3(0.0));
  vec3 hi=max(c-0.72,vec3(0.0));
  c=mix(c,0.72+0.28*(1.0-exp(-hi/0.28)),step(vec3(0.72),c));
  float l=dot(c,vec3(0.2126,0.7152,0.0722));
  c*=mix(vec3(0.97,0.99,1.04),vec3(1.025,1.0,0.975),smoothstep(0.15,0.75,l));
  return clamp(c,0.0,1.0);
}`;
export const DREAM_WGSL = `
fn dreamLook(c0: vec3f) -> vec3f {
  var c=max(c0,vec3f(0.0));
  let hi=max(c-0.72,vec3f(0.0));
  c=select(c,0.72+0.28*(1.0-exp(-hi/0.28)),c>=vec3f(0.72));
  let l=dot(c,vec3f(0.2126,0.7152,0.0722));
  c*=mix(vec3f(0.97,0.99,1.04),vec3f(1.025,1.0,0.975),smoothstep(0.15,0.75,l));
  return clamp(c,vec3f(0.0),vec3f(1.0));
}`;
