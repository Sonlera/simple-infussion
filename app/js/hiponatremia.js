/* Simple Infussion · Motor del módulo de hiponatremia
   Fuente: Schwarz C, Lindner G, Windpessl M, Knechtelsdorfer M, Säemann MD. Konsensusempfehlungen zur Diagnose
   und Therapie der Hyponatriämie der Österreichischen Gesellschaft für Nephrologie 2024.
   Wien Klin Wochenschr. 2024;136(Suppl 1):1–33. doi:10.1007/s00508-024-02325-5 (CC BY 4.0).
   Funciones puras: sin página ni estado. Ver docs/02-modulo-hiponatremia.md. */

import { num, fmt, PESO_MAX } from './motor.js';

/* ---------- Unidades de laboratorio ---------- */

export const UNIDADES_ION = ['mmol/L', 'mEq/L'];

/** Pasa una concentración a mmol/L. Para iones monovalentes (Na⁺, K⁺) mEq/L = mmol/L; para divalentes (Ca²⁺, Mg²⁺) mEq/L = 2 × mmol/L. */
export function aMmolL(valor, unidad, valencia = 1) {
  if (unidad === 'mmol/L') return valor;
  if (unidad === 'mEq/L') return valor / valencia;
  return NaN;
}

/** Lee un texto en la unidad indicada y lo devuelve en mmol/L (NaN si no es válido). */
const leerIon = (texto, unidad, valencia = 1) => aMmolL(num(texto), unidad || 'mmol/L', valencia);

/* ---------- Preparación del suero salino hipertónico ---------- */

/**
 * Receta para llegar a la concentración objetivo sustituyendo parte del suero base por concentrado:
 * se retiran x ml del suero base y se añaden x ml de concentrado.
 *   base·(V − x) + c·x = objetivo·V   →   x = V·(objetivo − base) / (c − base)
 * x se redondea a 0,5 ml (precisión práctica de una jeringa) y se devuelve la concentración resultante.
 * Cálculo propio (no procede de la guía): verificar con farmacia.
 * @returns null si el concentrado no supera la concentración objetivo
 */
export function recetaHipertonico(conc, H) {
  const V = H.sueroBase.volumen_ml, b = H.sueroBase.concentracion_pct, o = H.objetivo_pct, c = conc.concentracion_pct;
  if (!(c > o)) return null;
  const exacto = V * (o - b) / (c - b);
  const ml = Math.round(exacto * 2) / 2;
  const resultante = (b * (V - ml) + c * ml) / V;
  const enteros = Math.floor(ml / conc.envase_ml + 1e-9);
  return { ml, exacto, resultante_pct: resultante, envasesEnteros: enteros, resto_ml: ml - enteros * conc.envase_ml };
}

/** Cuántos envases de suero hipertónico hacen falta para un bolo y cuánto se pasa del último. */
export function envasesBolo(volumen, maxEnvase) {
  const n = Math.ceil(volumen / maxEnvase - 1e-9);
  return { envases: n, ultimo_ml: volumen - (n - 1) * maxEnvase };
}

const NUM = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const cuantas = (k, envase) => `${k === 1 ? 'una ampolla' : `${k <= 10 ? NUM[k] : k} ampollas`} de ${fmt(envase)} ml`;

/** Texto de la nota de preparación (pie de la instrucción para enfermería). Texto plano. */
export function textoPreparacion(opcion, H, volumenBolo) {
  const maxE = H.volumenMaximoEnvase_ml;
  const { envases, ultimo_ml } = envasesBolo(volumenBolo, maxE);
  if (opcion.preparado) {
    return envases === 1
      ? `(usar un envase de suero salino al 3 % preparado por farmacia)`
      : `(usar ${NUM[envases] || envases} envases de suero salino al 3 % preparados por farmacia: el primero entero y ${fmt(ultimo_ml)} ml del ${envases === 2 ? 'segundo' : 'último'})`;
  }
  const r = recetaHipertonico(opcion, H);
  if (!r) return null;
  const V = H.sueroBase.volumen_ml;
  const amp = r.resto_ml < 1e-9 ? cuantas(r.envasesEnteros, opcion.envase_ml)
    : r.envasesEnteros === 0 ? `${fmt(r.ml, 1)} ml de una ampolla de ${fmt(opcion.envase_ml)} ml`
    : `${cuantas(r.envasesEnteros, opcion.envase_ml)} y ${fmt(r.resto_ml, 1)} ml de otra`;
  const nombre = `cloruro sódico al ${fmt(opcion.concentracion_pct, 2)} %`;
  const paso = `sacar ${fmt(r.ml, 1)} ml de un suero fisiológico de ${fmt(V)} ml y añadir ${fmt(r.ml, 1)} ml de ${nombre}: ${amp}`;
  return envases === 1
    ? `(preparación: ${paso})`
    : `(preparar ${NUM[envases] || envases} sueros; en cada uno, ${paso}. Pasar el primero entero y ${fmt(ultimo_ml)} ml del ${envases === 2 ? 'segundo' : 'último'})`;
}

export const NA_RANGO_VALIDO = [90, 180];   // fuera de aquí: valor imposible o error de escritura
export const BOLO = { mlPorKg: 2, maximo_ml: 150, pesoDesconocido_ml: 100, minutos: 10, maxDosis: 3 };
export const RIESGOS = ['mal', 'alc', 'neo', 'hk', 'hp'];

/**
 * @param e {
 *   na: texto, peso: texto, pesoDesconocido: bool,
 *   sintomas: 0 | 1 | 2  (ninguno-leves, moderados, graves),
 *   aguda: bool, descenso: bool (> 10 mmol/L en < 48 h),
 *   volemia: 'hipo' | 'eu' | 'hiper',
 *   riesgos: { mal, alc, neo, hk, hp: bool },
 *   naOrina, kOrina: texto (opcionales, solo euvolemia),
 *   naControl: texto, bolos: 1 | 2 | 3,
 *   unidad: 'mmol/L' | 'mEq/L' (de todos los valores de Na y K; por defecto mmol/L). El resultado va siempre en mmol/L.
 * }
 */
export function evaluarNa(e) {
  const na = leerIon(e.na, e.unidad);
  if (isNaN(na)) return { estado: 'vacio' };
  if (na < NA_RANGO_VALIDO[0] || na > NA_RANGO_VALIDO[1]) return { estado: 'fueraRango', na };
  if (na >= 135) return { estado: 'normal', na };

  const pw = e.pesoDesconocido ? NaN : num(e.peso);
  const pesoOk = !isNaN(pw) && pw > 0 && pw <= PESO_MAX;
  const w = pesoOk ? pw : null;
  const sx = +e.sintomas;
  const aguda = !!e.aguda;
  const gravedad = na < 125 ? 'profunda' : na < 130 ? 'moderada' : 'leve';
  const altoRiesgo = na < 105 || RIESGOS.some(k => e.riesgos?.[k]);
  const limite24 = altoRiesgo ? 6 : 8;

  // Bolo de NaCl 3 %: síntomas moderados o graves, o aguda con descenso > 10 mmol/L
  const boloIndicado = sx >= 1 || (aguda && !!e.descenso);
  let bolo = null;
  if (boloIndicado) {
    const volumen = e.pesoDesconocido ? BOLO.pesoDesconocido_ml : (w ? Math.min(BOLO.maximo_ml, Math.round(BOLO.mlPorKg * w)) : null);
    bolo = {
      volumen,                                                   // null si falta el peso
      ritmo: volumen === null ? null : volumen * 60 / BOLO.minutos,  // ml/h para pasarlo en 10 min (cálculo propio)
      limitadoAlMaximo: !!w && BOLO.mlPorKg * w > BOLO.maximo_ml,
      porPesoDesconocido: !!e.pesoDesconocido
    };
  }

  const objetivos = {
    bolo: boloIndicado ? [na + 4, na + 6] : null,
    h24: aguda ? null : [na + 6, na + 8]
  };
  const limites = aguda ? null : { h24: na + 8, h48: na + 16, altoRiesgo: altoRiesgo ? [na + 4, na + 6] : null, sobrecorreccion: na + limite24 };

  const fluidoIsotonico = e.volemia === 'hipo' && w ? [Math.round(w), Math.round(1.25 * w)] : null;

  let furst = null;
  if (e.volemia === 'eu') {
    const una = leerIon(e.naOrina, e.unidad), uk = leerIon(e.kOrina, e.unidad);
    if (!isNaN(una) && !isNaN(uk)) {
      const cociente = (una + uk) / na;
      furst = { cociente, restriccion: cociente < 0.5 ? 1000 : cociente <= 1 ? 500 : null };  // null = la restricción sola no basta
    }
  }

  const sobrecorreccion = w
    ? { sg5_mlh: Math.min(500, Math.round(5 * w)), total_ml: Math.round(10 * w), umbralDiuresis_mlh: Math.round(1.5 * w) }
    : null;

  // Seguimiento tras el bolo
  let seguimiento = null;
  const ctl = leerIon(e.naControl, e.unidad);
  if (boloIndicado && !isNaN(ctl)) {
    const subida = ctl - na, nb = +e.bolos;
    let estado;
    if (!aguda && subida > limite24) estado = 'sobrecorreccion';
    else if (subida >= 4) estado = 'alcanzado';
    else if (nb < BOLO.maxDosis) estado = 'repetir';
    else estado = 'maximo';
    seguimiento = { estado, subida, siguienteDosis: estado === 'repetir' ? nb + 1 : null };
  }

  return {
    estado: 'hiponatremia', na, gravedad, sintomas: sx, aguda, volemia: e.volemia,
    peso: w, altoRiesgo, limite24, bolo, objetivos, limites, fluidoIsotonico, furst, sobrecorreccion, seguimiento
  };
}
