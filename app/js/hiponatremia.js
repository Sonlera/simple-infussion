/* PerfuCalc · Motor del módulo de hiponatremia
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

/**
 * Mensajes del seguimiento tras el bolo, en el orden en que se muestran. Texto plano (la interfaz lo escapa).
 * Si el sodio baja, primero la alerta de verificar las extracciones y después la propuesta condicionada
 * («Si las extracciones han sido verificadas, repetir bolo…»), decisión del autor (13/12/2026).
 * @param F  e.seguimiento   @param limite24 e.limite24   @param volumenBolo ml o null   @param unidad 'mmol/L' | 'mEq/L'
 * @returns [{ tipo: 'ok' | 'w' | 's', texto }]
 */
export function mensajesSeguimiento(F, limite24, volumenBolo, unidad = 'mmol/L', bolos = 1) {
  const vari = textoVariacion(F.subida, unidad);
  const dosis = F.siguienteDosis ? `bolo (dosis ${F.siguienteDosis} de ${BOLO.maxDosis})${volumenBolo ? `: ${volumenBolo} ml en 10 min` : ''}` : '';
  const m = [];
  if (F.alertaBajada) m.push({ tipo: 's', texto: 'Atención: El sodio ha bajado tras el bolo. Comprueba que las extracciones son correctas (p. ej., que no se haya extraído del brazo por el que pasa el suero y que se use siempre el mismo método: gasometría o laboratorio) antes de tomar decisiones.' });
  m.push({
    sobrecorreccion: { tipo: 's', texto: `${vari}: supera el límite de +${limite24} en 24 h. Sobrecorrección: aplica el plan de sobrecorrección.` },
    alcanzado: { tipo: 'ok', texto: `${vari}: objetivo inicial alcanzado. No repetir el bolo; si persisten los síntomas, buscar otras causas.` },
    repetir: { tipo: 'w', texto: F.alertaBajada
      ? `${vari} (objetivo: subida de 4–6). Si las extracciones han sido verificadas, repetir ${dosis}.`
      : `${vari} (objetivo: subida de 4–6). Si no mejoran los síntomas, repetir ${dosis}.` },
    maximo: { tipo: 'w', texto: `${vari} con ${BOLO.maxDosis} dosis ya administradas: máximo alcanzado. Reevaluar.` }
  }[F.estado]);
  if (F.alertaSubidaExcesiva) m.push({ tipo: 's', texto: `Atención: Subida mayor de la esperada para ${bolos} ${bolos === 1 ? 'bolo' : 'bolos'} (más de ${SUBIDA_MAX_POR_BOLO} ${unidad} por bolo). Comprueba que la primera y la segunda extracción son correctas antes de actuar.` });
  return m;
}

export const NA_RANGO_VALIDO = [90, 180];   // fuera de aquí: valor imposible o error de escritura
export const BOLO = { mlPorKg: 2, maximo_ml: 150, pesoDesconocido_ml: 100, minutos: 10, maxDosis: 3 };
export const RIESGOS = ['mal', 'alc', 'neo', 'hk', 'hp'];   // los síntomas graves no cuentan como alto riesgo (decisión del autor, 13/12/2026)
export const DIURESIS_POLIURIA = { mlPorKgH: 1, maximo_mlh: 100 };
/* Aviso de «subida mayor de la esperada» en el seguimiento: más de 6 mmol/L por cada bolo administrado.
   Criterio del autor (13/12/2026); coincide con el techo del objetivo de 4–6 mmol/L.
   Referencia orientativa (pendiente de verificar en el texto completo): Beck et al., Eur J Endocrinol 2025;192(6):754–62,
   doi:10.1093/ejendo/lvaf115, citada por esperar ~2,5 mmol/L por bolo. */
export const SUBIDA_MAX_POR_BOLO = 6;

/** Texto de la variación del sodio, sin signo: «Subida de 2 mmol/L», «Bajada de 3 mmol/L» o «Sin cambios (0 mmol/L)». Texto plano. */
export function textoVariacion(variacion, unidad = 'mmol/L') {
  const v = Math.round(variacion * 10) / 10;
  if (v === 0) return `Sin cambios (0 ${unidad})`;
  return `${v > 0 ? 'Subida' : 'Bajada'} de ${fmt(Math.abs(v), 1)} ${unidad}`;
}

/**
 * @param e {
 *   na: texto, peso: texto, pesoDesconocido: bool,
 *   sintomas: 0 | 1 | 2  (ninguno-leves, moderados, graves),
 *   aguda: bool,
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

  // Bolo de NaCl 3 %. Criterio del autor (13/12/2026); la guía austriaca 2024 basa la indicación en los síntomas.
  //   síntomas graves → siempre; Na < 125 → siempre, aunque no haya síntomas; Na 125–129 → con síntomas moderados o graves;
  //   Na 130–134 → solo con síntomas graves.
  const motivoBolo = sx === 2 ? 'graves' : gravedad === 'profunda' ? 'profunda' : gravedad === 'moderada' && sx === 1 ? 'moderadaSintomas' : null;
  const boloIndicado = motivoBolo !== null;
  let bolo = null;
  if (boloIndicado) {
    const volumen = e.pesoDesconocido ? BOLO.pesoDesconocido_ml : (w ? Math.min(BOLO.maximo_ml, Math.round(BOLO.mlPorKg * w)) : null);
    bolo = {
      volumen,                                                   // null si falta el peso
      ritmo: volumen === null ? null : volumen * 60 / BOLO.minutos,  // ml/h para pasarlo en 10 min (cálculo propio)
      limitadoAlMaximo: !!w && BOLO.mlPorKg * w > BOLO.maximo_ml,
      porPesoDesconocido: !!e.pesoDesconocido,
      motivo: motivoBolo                                         // 'graves' | 'profunda' | 'moderadaSintomas'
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

  // Desmopresina si hay poliuria: diuresis > 1 ml/kg/h o > 100 ml/h, lo que se alcance antes (umbral no validado externamente)
  const sobrecorreccion = w
    ? { sg5_mlh: Math.min(500, Math.round(5 * w)), total_ml: Math.round(10 * w), umbralDiuresis_mlh: Math.min(DIURESIS_POLIURIA.maximo_mlh, Math.round(DIURESIS_POLIURIA.mlPorKgH * w)) }
    : null;

  // Seguimiento tras el bolo
  let seguimiento = null;
  const ctl = leerIon(e.naControl, e.unidad);
  if (boloIndicado && !isNaN(ctl)) {
    const subida = Math.round((ctl - na) * 100) / 100, nb = +e.bolos;   // redondeo para evitar restos de coma flotante
    let estado;
    if (!aguda && subida > limite24) estado = 'sobrecorreccion';
    else if (subida >= 4) estado = 'alcanzado';
    else if (nb < BOLO.maxDosis) estado = 'repetir';
    else estado = 'maximo';
    seguimiento = {
      estado, subida, siguienteDosis: estado === 'repetir' ? nb + 1 : null,
      alertaBajada: subida < 0,                                    // comprobar las extracciones
      alertaSubidaExcesiva: subida > SUBIDA_MAX_POR_BOLO * nb      // > 6 por bolo, contado desde el Na inicial con todos los bolos
    };
  }

  return {
    estado: 'hiponatremia', na, gravedad, sintomas: sx, aguda, volemia: e.volemia,
    peso: w, altoRiesgo, limite24, bolo, objetivos, limites, fluidoIsotonico, furst, sobrecorreccion, seguimiento
  };
}
