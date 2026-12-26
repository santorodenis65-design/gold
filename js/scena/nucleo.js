// Il nucleo d'oro: le immagini di Nano Banana, tutte con lo stesso centro, fuse e mosse dalla scheda video. In ogni sezione prende una forma diversa. Tutto resta dentro un cerchio che sfuma nel nero.

const IMMAGINI = Object.freeze({ attesa: 'nucleo-attesa', vivo: 'nucleo-vivo', scoppio: 'nucleo-scoppio', giochi: 'forma-giochi', programmi: 'forma-programmi', memoria: 'forma-memoria' });
/** Che forma ha in ogni sezione: 0 è la rete d'energia. */
export const FORME = Object.freeze({ parla: 0, giochi: 1, app: 2, memoria: 3, opzioni: 3 });

const PUNTI = `#version 300 es
in vec2 a; out vec2 p; void main() { p = a; gl_Position = vec4(a, 0., 1.); }`;

const COLORI = `#version 300 es
precision highp float;
in vec2 p; out vec4 esce;
uniform sampler2D attesa, vivo, scoppio, giochi, programmi, memoria;
uniform int prima, dopo;
uniform float t, vita, forza, luce, onda, cambio;
uniform vec2 sguardo;
vec3 leggi(sampler2D da, vec2 q) { return texture(da, .5 + q * .5).rgb; }
mat2 ruota(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

vec3 rete(float d) {
  // la rete ondeggia: onde che partono dal centro, più forti quando l'AI lavora
  vec2 q = vec2(p.x, -p.y), verso = q / max(d, .001);
  float mossa = .010 + .020 * forza;
  q += verso * sin(d * 13. - t * (1.1 + forza * 3.2)) * mossa * smoothstep(.02, .4, d);
  float gira = sin(d * 5. - t * .5) * (.035 + .09 * forza) * d;
  q = ruota(gira) * q;
  q -= sguardo * (1. - d) * .05;
  // due copie che crescono dal centro, una nasce mentre l'altra svanisce: la rete scorre verso chi guarda, senza stacchi
  vec3 corre = vec3(0.);
  for (int i = 0; i < 2; i++) {
    float fase = fract(t * .085 + float(i) * .5), c = sin(3.14159 * fase);
    corre += leggi(vivo, q / (1. + .36 * fase)) * c * c;
  }
  float a = clamp(1. - vita, 0., 1.), c = clamp(vita - 1., 0., 1.);
  vec3 k = leggi(attesa, q) * (1.25 * a + .25) + corre * clamp(vita, 0., 1.) * (1. - .55 * c) * .82 + leggi(scoppio, q / (1. + .1 * c)) * c * .85;
  float battito = .5 + .5 * sin(t * (1.6 + 2.6 * forza));
  k += vec3(1., .82, .42) * exp(-d * d * 60.) * (.12 + .5 * forza) * (.6 + .6 * battito) * (1. - .7 * c);
  return k * smoothstep(1., .66, d);
}

/** Le forme delle sezioni: i cubi fluttuano, la rete di programmi gira piano, gli anelli della memoria girano in versi opposti. */
vec3 figura(int quale, float d) {
  if (quale == 0) return rete(d);
  float passo = t * (.09 + .25 * forza), respiro = 1. + .018 * sin(t * (1.3 + 2. * forza));
  vec2 q = vec2(p.x, -p.y) / respiro - sguardo * .03 * (1. - d);
  vec3 k;
  if (quale == 1) k = leggi(giochi, ruota(.13 * sin(t * .42)) * q * (1. + .035 * sin(t * .8)));
  else if (quale == 2) k = leggi(programmi, ruota(passo * .8) * q);
  else k = leggi(memoria, ruota(d < .2 ? passo * 1.4 : d < .48 ? -passo : passo * .6) * q);
  k *= .86 + .14 * sin(t * (1.6 + 2.6 * forza) - d * 5.) + .5 * forza * exp(-d * d * 14.);
  return k * smoothstep(1., .84, d);
}

void main() {
  float d = length(p);
  if (d > 1.) { esce = vec4(0.); return; }
  vec3 k;
  if (cambio >= 1. || prima == dopo) k = figura(dopo, d);
  else {
    // la forma nuova si apre dal centro, spinta da un bordo di luce
    float fronte = cambio * 1.25, apre = smoothstep(fronte, fronte - .22, d);
    k = mix(figura(prima, d), figura(dopo, d), apre) + vec3(1., .85, .45) * exp(-pow((d - fronte + .1) * 13., 2.)) * .3 * (1. - cambio);
  }
  // un anello di luce che si allarga quando succede qualcosa
  float anello = exp(-pow((d - onda) * 22., 2.)) * (1. - smoothstep(.55, 1., onda)) * step(.001, onda);
  k += (vec3(1., .85, .45) * .35 + k * 1.6) * anello * (1. - .7 * clamp(vita - 1., 0., 1.));
  k *= luce;
  esce = vec4(k, min(1., max(k.r, max(k.g, k.b)) * 1.15));
}`;

function programma(gl) {
  const p = gl.createProgram();
  for (const [tipo, testo] of [[gl.VERTEX_SHADER, PUNTI], [gl.FRAGMENT_SHADER, COLORI]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, testo);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`il nucleo non parte: ${gl.getProgramInfoLog(p)}`);
  return p;
}

async function trama(gl, posto, url) {
  const immagine = new Image();
  immagine.src = url;
  await immagine.decode();
  const piccola = Object.assign(document.createElement('canvas'), { width: 640, height: 640 });
  piccola.getContext('2d').drawImage(immagine, 0, 0, 640, 640);
  gl.activeTexture(gl.TEXTURE0 + posto);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, piccola);
  piccola.width = 0; // Safari tiene la memoria delle tele finché non si svuotano
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
}

/** Rende `disegna(stato)`. `nitido`: quanti pixel al massimo per ogni punto dello schermo. Senza scheda video adatta fallisce: chi chiama va avanti senza nucleo. */
export async function creaNucleo(tela, radice = 'img', nitido = 1.5) {
  const gl = tela.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) throw new Error('manca WebGL 2');
  let persa = false;
  tela.addEventListener('webglcontextlost', () => { persa = true; });
  const p = programma(gl);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(p, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries([...Object.keys(IMMAGINI), 't', 'vita', 'forza', 'luce', 'onda', 'sguardo', 'prima', 'dopo', 'cambio'].map((n) => [n, gl.getUniformLocation(p, n)]));
  await Promise.all(Object.values(IMMAGINI).map((nome, i) => trama(gl, i, `${radice}/${nome}.jpg`)));
  Object.keys(IMMAGINI).forEach((nome, i) => gl.uniform1i(u[nome], i));

  return Object.freeze({
    /** x, y, r in punti dello schermo; vita: 0 brace, 1 vivo, 2 scoppio; forza: quanto si agita; onda: raggio dell'anello, 0 niente; forma: [prima, dopo, quanto del passaggio è fatto]. */
    disegna({ x, y, r, t, vita, forza, luce, onda, sguardo, forma = [0, 0, 1] }) {
      if (persa) return;
      const punti = Math.min(devicePixelRatio, nitido), w = Math.round(innerWidth * punti), h = Math.round(innerHeight * punti);
      if (tela.width !== w || tela.height !== h) Object.assign(tela, { width: w, height: h });
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (r < 1 || luce <= 0.004) return;
      // si calcola solo il quadrato del nucleo, il resto dello schermo non costa niente
      gl.viewport(Math.round((x - r) * punti), Math.round((innerHeight - y - r) * punti), Math.round(2 * r * punti), Math.round(2 * r * punti));
      gl.uniform1f(u.t, t); gl.uniform1f(u.vita, vita); gl.uniform1f(u.forza, forza); gl.uniform1f(u.luce, luce); gl.uniform1f(u.onda, onda);
      gl.uniform1i(u.prima, forma[0]); gl.uniform1i(u.dopo, forma[1]); gl.uniform1f(u.cambio, forma[2]);
      gl.uniform2f(u.sguardo, sguardo[0], sguardo[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  });
}
