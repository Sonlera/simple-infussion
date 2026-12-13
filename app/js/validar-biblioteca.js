/* Simple Infussion · Comprobación de la estructura de la biblioteca de fármacos.
   La app no calcula con una biblioteca que no pase esta comprobación. */

import { leerUnidad, convertir, concentracion } from './motor.js';

const FORMAS = ['ampolla', 'vial'];
const DILUYENTES = ['SG 5 %', 'SF 0,9 %'];
const MODULOS = ['hiponatremia'];
const pos = n => typeof n === 'number' && isFinite(n) && n > 0;
const noNeg = n => typeof n === 'number' && isFinite(n) && n >= 0;

/** Devuelve una lista de errores (vacía si la biblioteca es correcta). */
export function validarBiblioteca(lib) {
  const err = [];
  if (!lib || typeof lib !== 'object') return ['La biblioteca no es un objeto.'];
  const b = lib.biblioteca;
  if (!b || !b.nombre || !b.version || !b.fecha) err.push('Faltan nombre, versión o fecha de la biblioteca.');
  else if (!/^\d+\.\d+\.\d+$/.test(b.version)) err.push(`La versión de la biblioteca (${b.version}) debe tener tres números: mayor.menor.revisión (p. ej., 0.6.0).`);
  if (!Array.isArray(lib.farmacos) || !lib.farmacos.length) return [...err, 'No hay fármacos.'];

  const ids = new Set();
  for (const f of lib.farmacos) {
    const q = `«${f.nombre || f.id || '?'}»`;
    if (!f.id || !f.nombre) err.push(`${q}: falta id o nombre.`);
    if (ids.has(f.id)) err.push(`${q}: id repetido.`);
    ids.add(f.id);
    if (typeof f.altoRiesgo !== 'boolean') err.push(`${q}: altoRiesgo debe ser true o false.`);
    if (f.modulo) { if (!MODULOS.includes(f.modulo)) err.push(`${q}: módulo desconocido.`); continue; }

    const U = leerUnidad(f.unidadDosis || '');
    if (!U.base) err.push(`${q}: falta la unidad de dosis.`);
    const min = f.rangoHabitual?.min, max = f.rangoHabitual?.max, duro = f.limiteDuro?.max;
    if (!noNeg(min) || !pos(max) || !pos(duro)) err.push(`${q}: rango habitual o límite duro incompletos.`);
    else {
      if (!(min < max)) err.push(`${q}: el mínimo habitual debe ser menor que el máximo.`);
      if (!(max < duro)) err.push(`${q}: el máximo habitual debe ser menor que el límite duro.`);
    }
    if (!Array.isArray(f.presentaciones) || !f.presentaciones.length) err.push(`${q}: sin presentaciones.`);
    if (!Array.isArray(f.diluciones) || !f.diluciones.length) err.push(`${q}: sin diluciones.`);
    if (!Array.isArray(f.avisos)) err.push(`${q}: avisos debe ser una lista.`);

    (f.presentaciones || []).forEach((p, i) => {
      const qp = `${q}, presentación ${i + 1}`;
      if (!pos(p.concentracion) || !pos(p.volumenEnvase_ml)) err.push(`${qp}: concentración o volumen no válidos.`);
      if (!FORMAS.includes(p.forma)) err.push(`${qp}: forma «${p.forma}» no reconocida.`);
      if (isNaN(convertir(p.unidad, U.base))) err.push(`${qp}: la unidad ${p.unidad} no se puede pasar a ${U.base}.`);
    });

    (f.diluciones || []).forEach((d, i) => {
      const qd = `${q}, dilución «${d.nombre || i + 1}»`;
      if (!pos(d.cantidad) || !pos(d.volumenFinal_ml)) err.push(`${qd}: cantidad o volumen final no válidos.`);
      if (!DILUYENTES.includes(d.diluyente)) err.push(`${qd}: diluyente «${d.diluyente}» no reconocido.`);
      if (!isFinite(concentracion(d, U.base))) err.push(`${qd}: la unidad ${d.unidad} no se puede pasar a ${U.base}.`);
      if (d.maximoHabitual != null && pos(duro) && !(pos(d.maximoHabitual) && d.maximoHabitual <= duro)) err.push(`${qd}: su máximo habitual debe ser positivo y no superar el límite duro.`);
      if (d.envase && d.envase !== 'jeringa') err.push(`${qd}: envase «${d.envase}» no reconocido.`);
      for (const p of f.presentaciones || []) {
        const ml = d.cantidad * convertir(d.unidad, p.unidad) / p.concentracion;
        if (!(ml < d.volumenFinal_ml) && d.envase !== 'jeringa') err.push(`${qd}: con la presentación de ${p.volumenEnvase_ml} ml el fármaco ocupa todo el volumen final.`);
      }
    });

    const tr = f.efecto?.tramos;
    if (tr) {
      if (tr[tr.length - 1].hasta !== null) err.push(`${q}: el último tramo de efecto debe quedar abierto (hasta: null).`);
      for (let i = 1; i < tr.length - 1; i++) if (!(tr[i].hasta > tr[i - 1].hasta)) err.push(`${q}: los tramos de efecto deben ir en orden creciente.`);
    }
  }
  // Opciones para preparar el suero salino hipertónico (obligatorias si existe el módulo de hiponatremia)
  if (lib.farmacos.some(f => f.modulo === 'hiponatremia')) {
    const H = lib.hipertonico;
    if (!H) err.push('Falta la sección «hipertonico» que necesita el módulo de hiponatremia.');
    else {
      const base = H.sueroBase || {};
      if (!pos(H.objetivo_pct) || !pos(base.concentracion_pct) || !pos(base.volumen_ml) || !pos(H.volumenMaximoEnvase_ml)) err.push('Hipertónico: faltan objetivo, suero base o volumen máximo de envase.');
      else {
        if (!(base.concentracion_pct < H.objetivo_pct)) err.push('Hipertónico: el suero base debe estar por debajo de la concentración objetivo.');
        if (base.volumen_ml > H.volumenMaximoEnvase_ml) err.push('Hipertónico: el suero base supera el volumen máximo de envase permitido.');
      }
      if (!Array.isArray(H.opciones) || !H.opciones.length) err.push('Hipertónico: no hay opciones de preparación.');
      const vistos = new Set();
      for (const o of H.opciones || []) {
        const q = `Hipertónico, «${o.nombre || o.id || '?'}»`;
        if (!o.id || !o.nombre) err.push(`${q}: falta id o nombre.`);
        if (vistos.has(o.id)) err.push(`${q}: id repetido.`);
        vistos.add(o.id);
        if (o.preparado) { if (!pos(o.envase_ml) || o.envase_ml > H.volumenMaximoEnvase_ml) err.push(`${q}: el envase preparado supera el volumen máximo permitido.`); continue; }
        if (!pos(o.concentracion_pct) || !(o.concentracion_pct > H.objetivo_pct)) err.push(`${q}: la concentración debe superar la concentración objetivo.`);
        if (!pos(o.envase_ml)) err.push(`${q}: volumen de envase no válido.`);
        if (pos(o.concentracion_pct) && pos(base.volumen_ml) && o.concentracion_pct > H.objetivo_pct) {
          const x = base.volumen_ml * (H.objetivo_pct - base.concentracion_pct) / (o.concentracion_pct - base.concentracion_pct);
          if (!(x < base.volumen_ml)) err.push(`${q}: no cabe en el suero base.`);
        }
      }
    }
  }
  return err;
}
