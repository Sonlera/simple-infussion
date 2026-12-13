/* PerfuCalc · Motor de cálculo de perfusiones
   Funciones puras: no tocan la página ni guardan estado. Se prueban en pruebas/. */

export const MASA = { mcg: 1, mg: 1000, g: 1e6 };
export const PESO_MAX = 350;          // por encima, peso inválido
export const PESO_RARO = [30, 200];   // fuera de este rango, aviso

/* ---------- Números y formato (es-ES) ---------- */

/** Lee un número escrito con coma o punto decimal. Devuelve NaN si no es un número positivo bien formado. */
export function num(s) {
  const t = String(s ?? '').trim().replace(',', '.');
  return /^\d*\.?\d+$/.test(t) ? parseFloat(t) : NaN;
}

/** Número con coma decimal, separador de miles y como máximo d decimales. */
export const fmt = (n, d = 2) => n.toLocaleString('es-ES', { maximumFractionDigits: d });

/** Igual que fmt pero sin separador de miles, para devolver un valor a un campo de texto. */
export const fmtCampo = (n, d) => n.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: false });

/* ---------- Unidades ---------- */

/** Descompone una unidad de dosis: "mcg/kg/min" → { base: 'mcg', porKg: true, porMin: true }. */
export function leerUnidad(u) {
  const p = u.split('/');
  return { base: p[0], porKg: p.includes('kg'), porMin: p[p.length - 1] === 'min' };
}

/** Factor para pasar de una unidad a otra (solo masa: mcg, mg, g). Unidades iguales → 1; incompatibles → NaN. */
export function convertir(de, a) {
  if (de === a) return 1;
  return MASA[de] && MASA[a] ? MASA[de] / MASA[a] : NaN;
}

/** Concentración de una dilución en la unidad base de la dosis, por ml. */
export function concentracion(dil, base) {
  return dil.cantidad * convertir(dil.unidad, base) / dil.volumenFinal_ml;
}

/* ---------- Peso ---------- */

/** Clasifica el peso escrito: vacio · invalido · raro · ok. */
export function validarPeso(texto) {
  if (String(texto ?? '').trim() === '') return { estado: 'vacio', kg: NaN };
  const kg = num(texto);
  if (isNaN(kg) || kg <= 0 || kg > PESO_MAX) return { estado: 'invalido', kg: NaN };
  if (kg < PESO_RARO[0] || kg > PESO_RARO[1]) return { estado: 'raro', kg };
  return { estado: 'ok', kg };
}

/* ---------- Cálculo principal ---------- */

/**
 * Calcula el ritmo (modo 'dosis') o la dosis administrada (modo 'ritmo').
 * @param farmaco  entrada de la biblioteca
 * @param e        { dilucion: índice, dil: dilución personalizada (opcional; si está, sustituye a la de la biblioteca),
 *                   peso: texto, valor: texto, modo: 'dosis' | 'ritmo' }
 * @returns {
 *   estado: 'incompleto' | 'ok' | 'fueraRango' | 'limite',
 *   peso: resultado de validarPeso (o null si la unidad no va por kg),
 *   valor: 'vacio' | 'invalido' | 'ok',
 *   rango: 'ok' | 'fuera' | 'limite' (de la dosis, aunque falte el peso en modo dosis),
 *   c, dosis, mlh, porHora, maxHabitual, unidad
 * }
 * 'limite' en modo dosis bloquea el cálculo; en modo ritmo informa de que la dosis resultante lo supera.
 */
export function calcular(farmaco, e) {
  const dil = e.dil || farmaco.diluciones[e.dilucion];
  const U = leerUnidad(farmaco.unidadDosis);
  const R = e.modo === 'ritmo';
  const c = concentracion(dil, U.base);
  const maxHabitual = dil.maximoHabitual ?? farmaco.rangoHabitual.max;
  const min = farmaco.rangoHabitual.min;
  const duro = farmaco.limiteDuro.max;
  const k60 = U.porMin ? 60 : 1;

  const r = { estado: 'ok', rango: 'ok', peso: null, valor: 'ok', c, dosis: NaN, mlh: NaN, porHora: NaN, maxHabitual, unidad: U };

  let w = 1;
  if (U.porKg) {
    r.peso = validarPeso(e.peso);
    w = r.peso.kg;
    if (r.peso.estado === 'vacio' || r.peso.estado === 'invalido') r.estado = 'incompleto';
  }

  const texto = String(e.valor ?? '');
  const v = num(texto);
  if (texto.trim() === '') { r.valor = 'vacio'; r.estado = 'incompleto'; }
  else if (isNaN(v) || v <= 0) { r.valor = 'invalido'; r.estado = 'incompleto'; }

  if (r.valor === 'ok') {
    if (R) { r.mlh = v; r.porHora = v * c; r.dosis = r.porHora / (w * k60); }
    else { r.dosis = v; r.porHora = v * w * k60; r.mlh = r.porHora / c; }
    // En modo dosis la dosis se conoce aunque falte el peso, así que los límites se comprueban igualmente.
    if (r.estado !== 'incompleto' || !R) {
      if (r.dosis > duro) { r.rango = 'limite'; r.estado = 'limite'; }
      else if (r.dosis > maxHabitual || r.dosis < min) { r.rango = 'fuera'; if (r.estado !== 'incompleto') r.estado = 'fueraRango'; }
    }
  }
  return r;
}

/** Tramo de efecto según la dosis (p. ej. dopamina). Devuelve el índice o -1. */
export function tramoActivo(farmaco, dosis) {
  const tr = farmaco.efecto?.tramos;
  if (!tr || !isFinite(dosis)) return -1;
  return tr.findIndex(t => t.hasta === null || dosis < t.hasta);
}

/* ---------- «¿Qué está pasando aquí?»: dosis de una perfusión ya puesta ---------- */

/** Número con unas 3 cifras significativas (máx. 4 decimales): 16 · 0,267 · 0,0056 · 229. */
export function fmtSig(n, cifras = 3) {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const d = Math.min(4, Math.max(0, cifras - 1 - Math.floor(Math.log10(Math.abs(n)))));
  return fmt(n, d);
}

/**
 * Unidades en que se puede escribir la cantidad de fármaco que lleva la mezcla:
 * mg y mcg (o UI, mEq…) y cada presentación de la biblioteca contada en envases.
 * @returns [{ id, etiqueta, aBase (unidad base de la dosis por cada 1), ml (volumen de fármaco por cada 1, o null) }]
 */
export function unidadesCantidad(farmaco) {
  const U = leerUnidad(farmaco.unidadDosis);
  const L = MASA[U.base]
    ? ['mg', 'mcg'].map(u => ({ id: u, etiqueta: u, aBase: convertir(u, U.base), ml: null }))
    : [{ id: U.base, etiqueta: U.base, aBase: 1, ml: null }];
  farmaco.presentaciones.forEach((p, i) => {
    const total = p.concentracion * p.volumenEnvase_ml;
    L.push({ id: 'p' + i, etiqueta: `${p.forma === 'vial' ? 'viales' : 'ampollas'} de ${fmt(total, 2)} ${p.unidad}/${fmt(p.volumenEnvase_ml)} ml`, aBase: total * convertir(p.unidad, U.base), ml: p.volumenEnvase_ml });
  });
  return L;
}

/**
 * Dosis que recibe el paciente con una mezcla cualquiera (no hace falta que sea una dilución de la biblioteca).
 * @param e { cantidad: texto, unidad: id de unidadesCantidad, volumen: texto (ml de la mezcla), mlh: texto, peso: texto }
 * @returns {
 *   estado: 'incompleto' | 'ok',
 *   campos: { cantidad, volumen, mlh: 'vacio' | 'invalido' | 'ok' }, peso: validarPeso,
 *   c (unidad base/ml), porHora (unidad base/h), volumenFarmaco_ml (si se cuenta en envases), excedeVolumen,
 *   absoluta: { h, min, unidad } (mg si es masa), relativa: { h, min, unidad } (mcg/kg si es masa) o null sin peso,
 *   dosis (en la unidad de prescripción; NaN si va por kg y falta el peso), rango: 'ok' | 'fuera' | 'limite' | null, tramo
 * }
 * Informa; no bloquea: la perfusión ya está puesta.
 */
export function dosisPerfusion(farmaco, e) {
  const U = leerUnidad(farmaco.unidadDosis), masa = !!MASA[U.base];
  const leer = t => String(t ?? '').trim() === '' ? 'vacio' : num(t) > 0 ? 'ok' : 'invalido';
  const campos = { cantidad: leer(e.cantidad), volumen: leer(e.volumen), mlh: leer(e.mlh) };
  const peso = validarPeso(e.peso);
  const uc = unidadesCantidad(farmaco).find(x => x.id === e.unidad);
  const r = { estado: 'ok', campos, peso, c: NaN, porHora: NaN, volumenFarmaco_ml: null, excedeVolumen: false, absoluta: null, relativa: null, dosis: NaN, rango: null, tramo: -1, unidad: U };
  if (!uc || Object.values(campos).some(v => v !== 'ok') || peso.estado === 'invalido') { r.estado = 'incompleto'; return r; }

  const n = num(e.cantidad), vol = num(e.volumen), mlh = num(e.mlh);
  r.c = n * uc.aBase / vol;
  r.porHora = mlh * r.c;
  if (uc.ml) { r.volumenFarmaco_ml = n * uc.ml; r.excedeVolumen = r.volumenFarmaco_ml > vol; }

  const ua = masa ? 'mg' : U.base, ur = masa ? 'mcg' : U.base;
  const h = r.porHora * convertir(U.base, ua);
  r.absoluta = { h, min: h / 60, unidad: ua };
  const kg = peso.kg;
  if (isFinite(kg)) { const hk = r.porHora * convertir(U.base, ur) / kg; r.relativa = { h: hk, min: hk / 60, unidad: ur }; }

  r.dosis = r.porHora / (U.porKg ? kg : 1) / (U.porMin ? 60 : 1);
  if (isFinite(r.dosis)) {
    r.rango = r.dosis > farmaco.limiteDuro.max ? 'limite'
      : r.dosis > farmaco.rangoHabitual.max || r.dosis < farmaco.rangoHabitual.min ? 'fuera' : 'ok';
    r.tramo = tramoActivo(farmaco, r.dosis);
  }
  return r;
}

/* ---------- Instrucción verbal para enfermería ---------- */

const DILUYENTE = { 'SG 5 %': 'suero glucosado al 5 %', 'SF 0,9 %': 'suero fisiológico' };
const NUMEROS = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const GENERO = { ampolla: { uno: 'una', plural: 'ampollas', medio: 'media' }, vial: { uno: 'un', plural: 'viales', medio: 'medio' } };

function envases(k, forma) {
  const g = GENERO[forma];
  if (k === 1) return `${g.uno} ${forma}`;
  return `${k <= 10 ? NUMEROS[k] : k} ${g.plural}`;
}

/**
 * Texto de preparación. Texto plano (la interfaz lo escapa).
 * @param iDil  índice de la dilución de la biblioteca o una dilución personalizada (objeto)
 * @param ritmo texto ya formateado del ritmo, o null si aún no debe mostrarse
 * @returns { error } o { orden, nota, pie, volumenFarmaco_ml }
 */
export function instruccion(farmaco, iPres, iDil, ritmo) {
  const p = farmaco.presentaciones[iPres], d = typeof iDil === 'object' ? iDil : farmaco.diluciones[iDil], g = GENERO[p.forma];
  const ml = d.cantidad * convertir(d.unidad, p.unidad) / p.concentracion;
  const n = ml / p.volumenEnvase_ml;
  const total = p.concentracion * p.volumenEnvase_ml;
  const envase = farmaco.presentaciones.length > 1
    ? `${fmt(total, 2)} ${p.unidad}/${fmt(p.volumenEnvase_ml)} ml`
    : `${fmt(total, 2)} ${p.unidad}`;
  if (ml > d.volumenFinal_ml) {
    return { error: `Con esta presentación no se puede preparar: el volumen de fármaco (${fmt(ml, 2)} ml) supera el volumen final (${fmt(d.volumenFinal_ml)} ml).` };
  }
  const NOMBRE = farmaco.nombre.toUpperCase();
  const k = Math.floor(n + 1e-9), fr = n - k, igual = (a, b) => Math.abs(a - b) < 1e-9;
  let que;
  if (igual(fr, 0)) que = `${envases(k, p.forma)} de ${NOMBRE} de ${envase}`;
  else if (igual(fr, .5)) que = `${k === 0 ? `${g.medio} ${p.forma}` : `${envases(k, p.forma)} y ${g.medio}`} de ${NOMBRE} de ${envase}`;
  else if (k === 0) que = `${fmt(ml, 2)} ml de ${g.uno} ${p.forma} de ${NOMBRE} de ${envase}`;
  else que = `${envases(k, p.forma)} y ${fmt(ml - k * p.volumenEnvase_ml, 2)} ml de otra de ${NOMBRE} de ${envase}`;
  const suero = DILUYENTE[d.diluyente] || d.diluyente;
  const empieza = ritmo ? ` y empieza a ${ritmo} ml/h` : '';
  if (d.envase === 'jeringa') {
    return { orden: `Carga ${que} en una jeringa de ${fmt(d.volumenFinal_ml)} ml, completa con ${suero} hasta ${fmt(d.volumenFinal_ml)} ml${empieza}.`, nota: d.nota || null, pie: null, volumenFarmaco_ml: ml };
  }
  return { orden: `Carga ${que} en un ${suero} de ${fmt(d.volumenFinal_ml)} ml${empieza}.`, nota: d.nota || null, pie: `(sacar ${fmt(ml, 2)} ml del suero al empezar)`, volumenFarmaco_ml: ml };
}

/** Texto del desplegable de presentaciones. */
export const etiquetaPresentacion = p =>
  `${fmt(p.concentracion, 2)} ${p.unidad}/ml · ${p.forma} de ${fmt(p.volumenEnvase_ml)} ml (${fmt(p.concentracion * p.volumenEnvase_ml, 2)} ${p.unidad})`;

/** Cartel de un fármaco con una sola presentación: «Presentación estándar: ampollas de 40 mg/ml en 5 ml». */
export function textoPresentacionUnica(p) {
  const forma = GENERO[p.forma]?.plural || p.forma;
  return `Presentación estándar: ${forma} de ${fmt(p.concentracion, 2)} ${p.unidad}/ml en ${fmt(p.volumenEnvase_ml)} ml${p.detalle ? ` (${p.detalle})` : ''}`;
}

/* ---------- Dilución: concentración estándar o personalizada ---------- */

export const DILUYENTES = ['SF 0,9 %', 'SG 5 %'];

/**
 * Estado de la dilución al elegir un fármaco o al pulsar «Limpiar datos»: concentración estándar (la primera de la biblioteca),
 * primera presentación, y cantidad y volumen rellenos con los de la dilución estándar.
 * @returns { modo: 'estandar' | 'personal', dil: índice, pres: índice o null (sin elegir), cant: texto, vol: texto, diluyente }
 */
export function dilucionInicial(farmaco, iDil = 0) {
  const d = farmaco.diluciones[iDil];
  return { modo: 'estandar', dil: iDil, pres: 0, cant: fmtCampo(d.cantidad, 4), vol: fmtCampo(d.volumenFinal_ml, 4), diluyente: d.diluyente };
}

/**
 * Cambia entre «Concentración estándar» y «Personalizar».
 * Personalizar vacía la cantidad de fármaco, el volumen de suero y la presentación (si hay varias; con una sola, se queda).
 * Volver a estándar restaura los valores de la dilución estándar elegida.
 */
export function cambiarModoDilucion(estado, farmaco, modo) {
  if (modo === 'estandar') return dilucionInicial(farmaco, estado.dil);
  return { ...estado, modo: 'personal', pres: farmaco.presentaciones.length > 1 ? null : 0, cant: '', vol: '' };
}

/**
 * Dilución con la que se calcula.
 * Estándar: la de la biblioteca. Personalizada: cantidad (en la unidad de la dilución estándar) y volumen escritos por el usuario,
 * con el diluyente elegido y el mismo tipo de envase (bolsa o jeringa) que la estándar.
 * @returns { estado: 'ok' | 'incompleto', campos: { cant, vol: 'vacio' | 'invalido' | 'ok' }, dil: objeto o null, personalizada: bool }
 */
export function dilucionActiva(farmaco, estado) {
  const base = farmaco.diluciones[estado.dil];
  if (estado.modo !== 'personal') return { estado: 'ok', campos: { cant: 'ok', vol: 'ok' }, dil: base, personalizada: false };
  const leer = t => String(t ?? '').trim() === '' ? 'vacio' : num(t) > 0 ? 'ok' : 'invalido';
  const campos = { cant: leer(estado.cant), vol: leer(estado.vol) };
  if (campos.cant !== 'ok' || campos.vol !== 'ok') return { estado: 'incompleto', campos, dil: null, personalizada: true };
  const dil = { nombre: 'Personalizada', cantidad: num(estado.cant), unidad: base.unidad, volumenFinal_ml: num(estado.vol), diluyente: estado.diluyente || base.diluyente };
  if (base.envase) dil.envase = base.envase;
  return { estado: 'ok', campos, dil, personalizada: true };
}
