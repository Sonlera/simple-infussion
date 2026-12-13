/* PerfuCalc · Pruebas automáticas del motor de cálculo.
   Los valores esperados están calculados a mano. Si cambia la biblioteca, revisar los casos que dependen de ella. */

import { num, fmt, convertir, leerUnidad, concentracion, validarPeso, calcular, tramoActivo, instruccion, fmtSig, unidadesCantidad, dosisPerfusion, textoPresentacionUnica, dilucionInicial, cambiarModoDilucion, dilucionActiva } from '../js/motor.js';
import { evaluarNa, aMmolL, textoVariacion, mensajesSeguimiento } from '../js/hiponatremia.js';
import { validarBiblioteca } from '../js/validar-biblioteca.js';
import { VERSION_APP } from '../js/version.js';
import { debeMostrarAviso, CLAVE_AVISO_ANTIGUA } from '../js/aviso.js';

const casos = [];
const grupo = (nombre, fn) => casos.push({ nombre, fn });
let G = [];
const prueba = (nombre, fn) => G.push({ nombre, fn });

class Fallo extends Error { }
const igual = (real, esperado, que = '') => {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) throw new Fallo(`${que}esperado ${JSON.stringify(esperado)}, obtenido ${JSON.stringify(real)}`);
};
const cerca = (real, esperado, que = '', tol = 1e-9) => {
  if (!(Math.abs(real - esperado) <= tol)) throw new Fallo(`${que}esperado ${esperado}, obtenido ${real}`);
};
const esNaN = (v, que = '') => { if (!Number.isNaN(v)) throw new Fallo(`${que}esperado NaN, obtenido ${v}`); };

/* =========================================================== */
/* Datos para las pruebas del funcionamiento sin conexión: se leen antes porque las pruebas son síncronas.
   Rutas relativas a la carpeta de la app ('./' es la página principal). */
export async function cargarPWA(base = '../') {
  const leer = async ruta => {
    try {
      const r = await fetch(base + (ruta === './' ? '' : ruta), { cache: 'no-store' });
      return { ok: r.ok, tipo: r.headers.get('content-type') || '', texto: r.ok ? await r.text() : '' };
    } catch (e) { return { ok: false, tipo: '', texto: '' }; }
  };
  const sw = await leer('sw.js'), man = await leer('manifest.webmanifest'), html = await leer('index.html');
  const m = sw.texto.match(/ARCHIVOS\s*=\s*(\[[\s\S]*?\])/);
  const archivos = m ? JSON.parse(m[1].replace(/'/g, '"')) : [];
  let manifest = null; try { manifest = JSON.parse(man.texto); } catch (e) { }
  const rutas = new Set([...archivos, ...(manifest?.icons || []).map(i => i.src)]);
  const estado = {};
  for (const r of rutas) { const x = await leer(r); estado[r] = { ok: x.ok, tipo: x.tipo, texto: r.endsWith('.js') ? x.texto : '' }; }
  return { swTexto: sw.texto, archivos, manifest, html: html.texto, estado };
}

export function definir(LIB, PWA) {
  const F = id => LIB.farmacos.find(x => x.id === id);
  const calc = (id, valor, peso = '70', extra = {}) => calcular(F(id), { dilucion: 0, peso, valor, modo: 'dosis', ...extra });

  grupo('Lectura de números y formato', () => {
    prueba('coma decimal', () => igual(num('0,1'), 0.1));
    prueba('punto decimal', () => igual(num('1.5'), 1.5));
    prueba('espacios alrededor', () => igual(num(' 70 '), 70));
    prueba('",5" se lee como 0,5', () => igual(num(',5'), 0.5));
    prueba('negativo no válido', () => esNaN(num('-3')));
    prueba('texto no válido', () => esNaN(num('abc')));
    prueba('vacío no válido', () => esNaN(num('')));
    prueba('dos comas no válido', () => esNaN(num('1,2,3')));
    prueba('formato con coma y sin ceros a la derecha', () => { igual(fmt(4.2, 1), '4,2'); igual(fmt(5, 2), '5'); igual(fmt(0.238095, 3), '0,238'); });
  });

  grupo('Unidades', () => {
    prueba('mg → mcg = 1000', () => igual(convertir('mg', 'mcg'), 1000));
    prueba('mcg → mg = 0,001', () => igual(convertir('mcg', 'mg'), 0.001));
    prueba('g → mg = 1000', () => igual(convertir('g', 'mg'), 1000));
    prueba('UI → UI = 1', () => igual(convertir('UI', 'UI'), 1));
    prueba('mg → UI incompatible', () => esNaN(convertir('mg', 'UI')));
    prueba('mEq → mg incompatible', () => esNaN(convertir('mEq', 'mg')));
    prueba('mcg/kg/min', () => igual(leerUnidad('mcg/kg/min'), { base: 'mcg', porKg: true, porMin: true }));
    prueba('mg/h', () => igual(leerUnidad('mg/h'), { base: 'mg', porKg: false, porMin: false }));
    prueba('mcg/min', () => igual(leerUnidad('mcg/min'), { base: 'mcg', porKg: false, porMin: true }));
    prueba('concentración 10 mg en 100 ml = 100 mcg/ml', () => igual(concentracion({ cantidad: 10, unidad: 'mg', volumenFinal_ml: 100 }, 'mcg'), 100));
  });

  grupo('Peso', () => {
    prueba('vacío', () => igual(validarPeso('').estado, 'vacio'));
    prueba('0 kg inválido', () => igual(validarPeso('0').estado, 'invalido'));
    prueba('351 kg inválido', () => igual(validarPeso('351').estado, 'invalido'));
    prueba('350 kg raro (aviso)', () => igual(validarPeso('350').estado, 'raro'));
    prueba('25 kg raro (aviso)', () => igual(validarPeso('25').estado, 'raro'));
    prueba('30 kg normal', () => igual(validarPeso('30').estado, 'ok'));
    prueba('70,5 kg normal', () => igual(validarPeso('70,5'), { estado: 'ok', kg: 70.5 }));
    prueba('texto inválido', () => igual(validarPeso('setenta').estado, 'invalido'));
  });

  grupo('Dosis → ml/h (biblioteca de ejemplo)', () => {
    const casosRitmo = [
      ['nora', '0,1', '70', 0, 4.2, 'Noradrenalina estándar 0,1 mcg/kg/min · 70 kg'],
      ['nora', '0,2', '80', 0, 9.6, 'Noradrenalina estándar 0,2 mcg/kg/min · 80 kg'],
      ['nora', '0,1', '70', 1, 2.1, 'Noradrenalina concentrada 0,1 mcg/kg/min · 70 kg'],
      ['dobu', '5', '80', 0, 24, 'Dobutamina 5 mcg/kg/min · 80 kg'],
      ['dobu', '5', '70', 0, 21, 'Dobutamina 5 mcg/kg/min · 70 kg'],
      ['dopa', '5', '70', 0, 13.125, 'Dopamina 5 mcg/kg/min · 70 kg'],
      ['ntg', '50', '', 0, 15, 'Nitroglicerina 50 mcg/min'],
      ['iso', '2', '', 0, 30, 'Isoprenalina 2 mcg/min'],
      ['amio', '37,5', '', 0, 20.833333333333332, 'Amiodarona 37,5 mg/h'],
      ['ins', '2', '', 0, 2, 'Insulina 2 UI/h'],
      ['kcl', '10', '', 0, 250, 'Cloruro potásico periférico 10 mEq/h'],
      ['kcl', '15', '', 1, 37.5, 'Cloruro potásico central 15 mEq/h'],
      ['furo', '10', '', 0, 10, 'Furosemida 10 mg/h'],
      ['morf', '2', '', 0, 2, 'Morfina 2 mg/h'],
      ['flum', '0,2', '', 0, 10, 'Flumazenilo 0,2 mg/h']
    ];
    for (const [id, dosis, peso, dil, esperado, nombre] of casosRitmo) {
      prueba(`${nombre} → ${fmt(esperado, 3)} ml/h`, () => {
        const r = calc(id, dosis, peso, { dilucion: dil });
        igual(r.estado, 'ok', 'estado: ');
        cerca(r.mlh, esperado, 'ml/h: ', 1e-9);
      });
    }
    prueba('Los fármacos sin /kg ignoran el peso', () => cerca(calc('ins', '2', '').mlh, 2));
  });

  grupo('Límites de dosis', () => {
    prueba('Noradrenalina 5 mcg/kg/min → bloqueado (límite duro 3)', () => igual(calc('nora', '5').estado, 'limite'));
    prueba('Noradrenalina 3 mcg/kg/min (justo en el límite duro) → fuera de rango, no bloqueado', () => igual(calc('nora', '3').estado, 'fueraRango'));
    prueba('Noradrenalina 1,5 → fuera de rango (máximo habitual 1)', () => igual(calc('nora', '1,5').estado, 'fueraRango'));
    prueba('Noradrenalina 1 (justo en el máximo) → ok', () => igual(calc('nora', '1').estado, 'ok'));
    prueba('Noradrenalina 0,01 → fuera de rango por debajo', () => igual(calc('nora', '0,01').estado, 'fueraRango'));
    prueba('Bloqueo aunque falte el peso', () => igual(calc('nora', '5', '').estado, 'limite'));
    prueba('Fuera de rango sin peso: incompleto, pero avisa del rango', () => { const r = calc('nora', '1,5', ''); igual(r.estado, 'incompleto'); igual(r.rango, 'fuera'); });
    prueba('KCl periférico 15 mEq/h → fuera de rango', () => igual(calc('kcl', '15').estado, 'fueraRango'));
    prueba('KCl central 15 mEq/h → ok (la dilución eleva el máximo a 20)', () => igual(calc('kcl', '15', '', { dilucion: 1 }).estado, 'ok'));
    prueba('KCl central 25 mEq/h → bloqueado', () => igual(calc('kcl', '25', '', { dilucion: 1 }).estado, 'limite'));
  });

  grupo('Entradas incompletas o erróneas', () => {
    prueba('Dosis vacía', () => { const r = calc('nora', ''); igual(r.estado, 'incompleto'); igual(r.valor, 'vacio'); });
    prueba('Dosis negativa', () => { const r = calc('nora', '-1'); igual(r.estado, 'incompleto'); igual(r.valor, 'invalido'); });
    prueba('Dosis cero', () => igual(calc('nora', '0').valor, 'invalido'));
    prueba('Dosis con texto', () => igual(calc('nora', 'abc').valor, 'invalido'));
    prueba('Peso vacío', () => { const r = calc('nora', '0,1', ''); igual(r.estado, 'incompleto'); esNaN(r.mlh); });
    prueba('Peso 0', () => igual(calc('nora', '0,1', '0').estado, 'incompleto'));
    prueba('Peso 700', () => igual(calc('nora', '0,1', '700').estado, 'incompleto'));
    prueba('Peso 25 calcula, con aviso de peso', () => { const r = calc('nora', '0,1', '25'); igual(r.estado, 'ok'); igual(r.peso.estado, 'raro'); });
  });

  grupo('ml/h → dosis (cálculo inverso)', () => {
    const inv = (id, ml, peso = '70', dil = 0) => calcular(F(id), { dilucion: dil, peso, valor: ml, modo: 'ritmo' });
    prueba('Noradrenalina 10 ml/h · 70 kg → 0,238 mcg/kg/min', () => cerca(inv('nora', '10').dosis, 10 * 100 / (70 * 60)));
    prueba('Noradrenalina 200 ml/h → por encima del límite', () => igual(inv('nora', '200').estado, 'limite'));
    prueba('Sin peso → incompleto', () => igual(inv('nora', '10', '').estado, 'incompleto'));
    prueba('Insulina 3 ml/h → 3 UI/h', () => cerca(inv('ins', '3', '').dosis, 3));
    prueba('Amiodarona 20 ml/h → 36 mg/h', () => cerca(inv('amio', '20', '').dosis, 36));
    prueba('Ida y vuelta en todos los fármacos y diluciones', () => {
      for (const x of LIB.farmacos.filter(x => !x.modulo)) x.diluciones.forEach((d, i) => {
        const dosis = (x.rangoHabitual.min + Math.min(x.rangoHabitual.max, d.maximoHabitual ?? Infinity)) / 2 || 1;
        const ida = calcular(x, { dilucion: i, peso: '70', valor: String(dosis), modo: 'dosis' });
        const vuelta = calcular(x, { dilucion: i, peso: '70', valor: String(ida.mlh), modo: 'ritmo' });
        cerca(vuelta.dosis, dosis, `${x.nombre} ${d.nombre}: `, 1e-9);
      });
    });
  });

  grupo('Tramos de efecto (dopamina)', () => {
    const d = F('dopa');
    [[2, 0], [2.99, 0], [3, 1], [5, 1], [9.99, 1], [10, 2], [15, 2]].forEach(([dosis, t]) =>
      prueba(`${fmt(dosis)} mcg/kg/min → ${d.efecto.tramos[t].nombre}`, () => igual(tramoActivo(d, dosis), t)));
    prueba('Sin dosis válida → ninguno', () => igual(tramoActivo(d, NaN), -1));
    prueba('Fármaco sin tramos → ninguno', () => igual(tramoActivo(F('nora'), 0.1), -1));
  });

  grupo('Instrucción para enfermería', () => {
    const ins = (id, pres, dil, ritmo = null) => instruccion(F(id), pres, dil, ritmo);
    prueba('Noradrenalina 10 mg/10 ml, estándar, con ritmo', () => {
      const r = ins('nora', 0, 0, '4,2');
      igual(r.orden, 'Carga una ampolla de NORADRENALINA de 10 mg/10 ml en un suero glucosado al 5 % de 100 ml y empieza a 4,2 ml/h.');
      igual(r.pie, '(sacar 10 ml del suero al empezar)');
    });
    prueba('Noradrenalina 4 mg/4 ml → dos ampollas y media', () => igual(ins('nora', 1, 0).orden, 'Carga dos ampollas y media de NORADRENALINA de 4 mg/4 ml en un suero glucosado al 5 % de 100 ml.'));
    prueba('Noradrenalina 5 mg/10 ml → dos ampollas, sacar 20 ml', () => { const r = ins('nora', 2, 0); igual(r.orden, 'Carga dos ampollas de NORADRENALINA de 5 mg/10 ml en un suero glucosado al 5 % de 100 ml.'); igual(r.pie, '(sacar 20 ml del suero al empezar)'); });
    prueba('Noradrenalina 4 mg/4 ml concentrada → cinco ampollas', () => igual(ins('nora', 1, 1).orden, 'Carga cinco ampollas de NORADRENALINA de 4 mg/4 ml en un suero glucosado al 5 % de 100 ml.'));
    prueba('Una sola presentación: solo la cantidad (un vial de 250 mg)', () => igual(ins('dobu', 0, 0).orden, 'Carga un vial de DOBUTAMINA de 250 mg en un suero glucosado al 5 % de 250 ml.'));
    prueba('Dopamina → dos ampollas de 200 mg', () => igual(ins('dopa', 0, 0).orden, 'Carga dos ampollas de DOPAMINA de 200 mg en un suero glucosado al 5 % de 250 ml.'));
    prueba('Amiodarona → seis ampollas, sacar 18 ml', () => { const r = ins('amio', 0, 0); igual(r.orden, 'Carga seis ampollas de AMIODARONA de 150 mg en un suero glucosado al 5 % de 500 ml.'); igual(r.pie, '(sacar 18 ml del suero al empezar)'); });
    prueba('KCl central lleva la nota de vía central', () => { const r = ins('kcl', 0, 1); igual(r.orden, 'Carga dos ampollas de CLORURO POTÁSICO de 20 mEq/10 ml en un suero fisiológico de 100 ml.'); igual(r.nota, 'Solo por vía central.'); });
    prueba('Insulina → ml de un vial', () => igual(ins('ins', 0, 0).orden, `Carga 1 ml de un vial de INSULINA RÁPIDA de ${fmt(1000, 2)} UI en un suero fisiológico de 100 ml.`));
    prueba('Furosemida 250 mg/25 ml → 10 ml de una ampolla', () => igual(ins('furo', 1, 0).orden, 'Carga 10 ml de una ampolla de FUROSEMIDA de 250 mg/25 ml en un suero fisiológico de 100 ml.'));
    prueba('Morfina en jeringa, sin pie de "sacar"', () => {
      const r = ins('morf', 0, 0, '2');
      igual(r.orden, 'Carga cinco ampollas de MORFINA de 10 mg/1 ml en una jeringa de 50 ml, completa con suero fisiológico hasta 50 ml y empieza a 2 ml/h.');
      igual(r.pie, null);
    });
    const sint = { nombre: 'Prueba', presentaciones: [{ concentracion: 1, unidad: 'mg', volumenEnvase_ml: 4, forma: 'ampolla' }, { concentracion: 1, unidad: 'mg', volumenEnvase_ml: 2, forma: 'vial' }], diluciones: [{ cantidad: 9, unidad: 'mg', volumenFinal_ml: 100, diluyente: 'SF 0,9 %' }, { cantidad: 10, unidad: 'mg', volumenFinal_ml: 5, diluyente: 'SF 0,9 %' }, { cantidad: 1, unidad: 'mg', volumenFinal_ml: 50, diluyente: 'SF 0,9 %' }] };
    prueba('Envases enteros más una fracción', () => igual(instruccion(sint, 0, 0, null).orden, 'Carga dos ampollas y 1 ml de otra de PRUEBA de 4 mg/4 ml en un suero fisiológico de 100 ml.'));
    prueba('Medio vial', () => igual(instruccion(sint, 1, 2, null).orden, 'Carga medio vial de PRUEBA de 2 mg/2 ml en un suero fisiológico de 50 ml.'));
    prueba('Imposible: el fármaco no cabe en el volumen final', () => { const r = instruccion(sint, 0, 1, null); if (!r.error) throw new Fallo('debía devolver error'); });
    prueba('Todas las combinaciones de la biblioteca se pueden preparar', () => {
      for (const x of LIB.farmacos.filter(x => !x.modulo)) x.presentaciones.forEach((p, i) => x.diluciones.forEach((d, j) => {
        const r = instruccion(x, i, j, '1');
        if (r.error) throw new Fallo(`${x.nombre}: ${r.error}`);
      }));
    });
  });

  grupo('Presentaciones de CIMA y dilución estándar o personalizada', () => {
    const W = { peso: '70', modo: 'dosis' };
    // Presentaciones: una sola → cartel; varias → desplegable
    prueba('Dopamina: una presentación → cartel «ampollas de 40 mg/ml en 5 ml»', () => { igual(F('dopa').presentaciones.length, 1); igual(textoPresentacionUnica(F('dopa').presentaciones[0]), 'Presentación estándar: ampollas de 40 mg/ml en 5 ml'); });
    prueba('Dobutamina: cartel «viales de 12,5 mg/ml en 20 ml»', () => igual(textoPresentacionUnica(F('dobu').presentaciones[0]), 'Presentación estándar: viales de 12,5 mg/ml en 20 ml'));
    prueba('Insulina: un vial de 100 UI/ml en 10 ml, con las insulinas que lo tienen', () => { igual(F('ins').presentaciones.length, 1); igual(textoPresentacionUnica(F('ins').presentaciones[0]), 'Presentación estándar: viales de 100 UI/ml en 10 ml (insulina humana regular, aspart o aspart de acción más rápida)'); });
    prueba('Noradrenalina: 5 presentaciones (desplegable), todas en base y de CIMA', () => { const P = F('nora').presentaciones; igual(P.length, 5); igual(P.every(p => p.expresadoComo === 'base' && /^CIMA/.test(p.fuente)), true); });
    prueba('Varias presentaciones: KCl 4, morfina 5, flumazenilo 2, furosemida 2', () => igual(['kcl', 'morf', 'flum', 'furo'].map(id => F(id).presentaciones.length), [4, 5, 2, 2]));
    prueba('Una presentación: dobutamina, dopamina, nitroglicerina, isoprenalina, amiodarona, insulina', () => igual(['dobu', 'dopa', 'ntg', 'iso', 'amio', 'ins'].every(id => F(id).presentaciones.length === 1), true));
    // Estándar por defecto
    prueba('Por defecto: concentración estándar, dopamina 400 mg en 250 ml, primera presentación', () => igual(dilucionInicial(F('dopa')), { modo: 'estandar', dil: 0, pres: 0, cant: '400', vol: '250', diluyente: 'SG 5 %' }));
    prueba('Estándar: la dilución activa es la de la biblioteca', () => { const A = dilucionActiva(F('dopa'), dilucionInicial(F('dopa'))); igual(A.estado, 'ok'); igual(A.personalizada, false); igual(A.dil, F('dopa').diluciones[0]); });
    prueba('Estándar con instrucción: dopamina 5 mcg/kg/min, 70 kg → 13,1 ml/h y dos ampollas', () => {
      const x = F('dopa'), A = dilucionActiva(x, dilucionInicial(x));
      cerca(calcular(x, { ...W, dilucion: 0, dil: A.dil, valor: '5' }).mlh, 13.125);
      igual(instruccion(x, 0, A.dil, '13,1').orden, 'Carga dos ampollas de DOPAMINA de 200 mg en un suero glucosado al 5 % de 250 ml y empieza a 13,1 ml/h.');
    });
    // Personalizar
    prueba('Personalizar limpia cantidad, volumen y presentación (noradrenalina, varias)', () => { const e = cambiarModoDilucion(dilucionInicial(F('nora')), F('nora'), 'personal'); igual([e.modo, e.cant, e.vol, e.pres], ['personal', '', '', null]); });
    prueba('Personalizar con una sola presentación: la presentación se queda', () => igual(cambiarModoDilucion(dilucionInicial(F('dopa')), F('dopa'), 'personal').pres, 0));
    prueba('Personalizada vacía → incompleta, sin dilución', () => { const A = dilucionActiva(F('dopa'), cambiarModoDilucion(dilucionInicial(F('dopa')), F('dopa'), 'personal')); igual(A.estado, 'incompleto'); igual(A.campos, { cant: 'vacio', vol: 'vacio' }); igual(A.dil, null); });
    prueba('Personalizada con volumen 0 → inválido', () => igual(dilucionActiva(F('dopa'), { modo: 'personal', dil: 0, pres: 0, cant: '400', vol: '0', diluyente: 'SF 0,9 %' }).campos.vol, 'invalido'));
    prueba('Dopamina 400 mg en 250 ml de SF, 70 kg, 5 mcg/kg/min → 1600 mcg/ml, 21 000 mcg/h → 13,125 ml/h', () => {
      const x = F('dopa'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 0, cant: '400', vol: '250', diluyente: 'SF 0,9 %' });
      igual(A.dil, { nombre: 'Personalizada', cantidad: 400, unidad: 'mg', volumenFinal_ml: 250, diluyente: 'SF 0,9 %' });
      const r = calcular(x, { ...W, dilucion: 0, dil: A.dil, valor: '5' }); cerca(r.c, 1600); cerca(r.porHora, 21000); cerca(r.mlh, 13.125);
      const i = instruccion(x, 0, A.dil, '13,1'); igual(i.orden, 'Carga dos ampollas de DOPAMINA de 200 mg en un suero fisiológico de 250 ml y empieza a 13,1 ml/h.'); igual(i.pie, '(sacar 10 ml del suero al empezar)');
    });
    prueba('Dopamina 200 mg en 100 ml, 80 kg, 10 mcg/kg/min → 2000 mcg/ml, 48 000 mcg/h → 24 ml/h', () => {
      const x = F('dopa'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 0, cant: '200', vol: '100', diluyente: 'SG 5 %' });
      cerca(calcular(x, { peso: '80', modo: 'dosis', dilucion: 0, dil: A.dil, valor: '10' }).mlh, 24);
    });
    prueba('Noradrenalina 8 mg en 50 ml con ampollas de 8 ml, 70 kg, 0,1 mcg/kg/min → 160 mcg/ml → 2,625 ml/h; una ampolla', () => {
      const x = F('nora'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 3, cant: '8', vol: '50', diluyente: 'SG 5 %' });
      cerca(calcular(x, { ...W, dilucion: 0, dil: A.dil, valor: '0,1' }).mlh, 2.625);
      igual(instruccion(x, 3, A.dil, null).orden, 'Carga una ampolla de NORADRENALINA de 8 mg/8 ml en un suero glucosado al 5 % de 50 ml.');
    });
    prueba('Personalizada que no cabe: 60 mg de noradrenalina (60 ml) en 50 ml → error', () => { const x = F('nora'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 0, cant: '60', vol: '50', diluyente: 'SG 5 %' }); if (!instruccion(x, 0, A.dil, null).error) throw new Fallo('debía devolver error'); });
    prueba('Personalizada por encima del límite duro: se bloquea igual (noradrenalina 4 mcg/kg/min)', () => { const x = F('nora'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 0, cant: '8', vol: '50', diluyente: 'SG 5 %' }); igual(calcular(x, { ...W, dilucion: 0, dil: A.dil, valor: '4' }).estado, 'limite'); });
    prueba('Personalizada en jeringa (morfina): conserva el envase de la estándar', () => { const A = dilucionActiva(F('morf'), { modo: 'personal', dil: 0, pres: 0, cant: '20', vol: '20', diluyente: 'SF 0,9 %' }); igual(A.dil.envase, 'jeringa'); igual(instruccion(F('morf'), 0, A.dil, null).orden, 'Carga dos ampollas de MORFINA de 10 mg/1 ml en una jeringa de 20 ml, completa con suero fisiológico hasta 20 ml.'); });
    prueba('Cálculo inverso con personalizada: 13,125 ml/h → 5 mcg/kg/min', () => { const x = F('dopa'), A = dilucionActiva(x, { modo: 'personal', dil: 0, pres: 0, cant: '400', vol: '250', diluyente: 'SF 0,9 %' }); cerca(calcular(x, { peso: '70', modo: 'ritmo', dilucion: 0, dil: A.dil, valor: '13,125' }).dosis, 5); });
    // Volver a estándar y cambiar de dilución estándar
    prueba('Volver a estándar restaura cantidad, volumen y presentación', () => { const x = F('nora'); const p = { ...cambiarModoDilucion(dilucionInicial(x), x, 'personal'), cant: '8', vol: '50', pres: 3 }; igual(cambiarModoDilucion(p, x, 'estandar'), dilucionInicial(x)); });
    prueba('Volver a estándar mantiene la dilución estándar elegida (noradrenalina concentrada 20 mg en 100 ml)', () => { const x = F('nora'); const p = cambiarModoDilucion(dilucionInicial(x, 1), x, 'personal'); igual(cambiarModoDilucion(p, x, 'estandar'), { modo: 'estandar', dil: 1, pres: 0, cant: '20', vol: '100', diluyente: 'SG 5 %' }); });
    prueba('Cambiar de fármaco reinicia: el estado inicial de cada fármaco es su estándar', () => { igual(dilucionInicial(F('ins')), { modo: 'estandar', dil: 0, pres: 0, cant: '100', vol: '100', diluyente: 'SF 0,9 %' }); igual(dilucionInicial(F('amio')).cant, '900'); });
  });

  grupo('Biblioteca de fármacos', () => {
    prueba('La biblioteca actual no tiene errores de estructura', () => igual(validarBiblioteca(LIB), []));
    const copia = () => JSON.parse(JSON.stringify(LIB));
    const detecta = (nombre, romper) => prueba(`Detecta: ${nombre}`, () => { const L = copia(); romper(L); if (!validarBiblioteca(L).length) throw new Fallo('no se detectó'); });
    const nora = L => L.farmacos.find(x => x.id === 'nora');
    detecta('mínimo mayor que el máximo', L => { nora(L).rangoHabitual.min = 2; });
    detecta('máximo habitual por encima del límite duro', L => { nora(L).limiteDuro.max = 0.5; });
    detecta('id repetido', L => { L.farmacos[1].id = 'nora'; });
    detecta('diluyente desconocido', L => { nora(L).diluciones[0].diluyente = 'agua'; });
    detecta('unidad incompatible', L => { L.farmacos.find(x => x.id === 'ins').presentaciones[0].unidad = 'mg'; });
    detecta('concentración negativa', L => { nora(L).presentaciones[0].concentracion = -1; });
    detecta('volumen final cero', L => { nora(L).diluciones[0].volumenFinal_ml = 0; });
    detecta('el fármaco no cabe en el suero', L => { nora(L).diluciones[0].volumenFinal_ml = 5; });
    detecta('falta el límite duro', L => { delete nora(L).limiteDuro; });
    detecta('último tramo de efecto cerrado', L => { L.farmacos.find(x => x.id === 'dopa').efecto.tramos[2].hasta = 50; });
    detecta('sin fecha de versión', L => { delete L.biblioteca.fecha; });
    detecta('presentación repetida (dos marcas cuentan como una)', L => { L.farmacos.find(x => x.id === 'dopa').presentaciones.push({ ...L.farmacos.find(x => x.id === 'dopa').presentaciones[0] }); });
    detecta('presentación con fuente vacía', L => { nora(L).presentaciones[0].fuente = ' '; });
    detecta('presentación con detalle vacío', L => { L.farmacos.find(x => x.id === 'ins').presentaciones[0].detalle = ''; });
    detecta('versión de la biblioteca con solo dos números', L => { L.biblioteca.version = '0.6'; });
  });

  grupo('Hiponatremia · clasificación', () => {
    const base = { peso: '70', sintomas: 0, aguda: false, volemia: 'eu', riesgos: {} };
    const ev = (na, extra = {}) => evaluarNa({ ...base, na, ...extra });
    prueba('Sin dato', () => igual(ev('').estado, 'vacio'));
    prueba('85 → fuera de rango', () => igual(ev('85').estado, 'fueraRango'));
    prueba('185 → fuera de rango', () => igual(ev('185').estado, 'fueraRango'));
    prueba('140 → normal', () => igual(ev('140').estado, 'normal'));
    prueba('135 → normal', () => igual(ev('135').estado, 'normal'));
    prueba('134,9 → leve', () => igual(ev('134,9').gravedad, 'leve'));
    prueba('130 → leve', () => igual(ev('130').gravedad, 'leve'));
    prueba('129 → moderada', () => igual(ev('129').gravedad, 'moderada'));
    prueba('125 → moderada', () => igual(ev('125').gravedad, 'moderada'));
    prueba('124 → profunda', () => igual(ev('124').gravedad, 'profunda'));
    prueba('Na < 105 → alto riesgo automático', () => igual(ev('104').altoRiesgo, true));
    prueba('Na 105 sin factores → sin alto riesgo', () => igual(ev('105').altoRiesgo, false));
    prueba('Síntomas graves con Na 120 → sin alto riesgo, límite +8 (126 → 128)', () => { const r = ev('120', { sintomas: 2 }); igual(r.altoRiesgo, false); igual(r.limite24, 8); igual(r.limites.h24, 128); igual(r.limites.altoRiesgo, null); igual(r.limites.sobrecorreccion, 128); });
    prueba('Un factor de riesgo → alto riesgo, límite 6', () => { const r = ev('118', { riesgos: { alc: true } }); igual(r.altoRiesgo, true); igual(r.limite24, 6); igual(r.limites.altoRiesgo, [122, 124]); });
  });

  grupo('Hiponatremia · bolo de NaCl 3 %', () => {
    const base = { na: '118', peso: '70', sintomas: 2, aguda: false, volemia: 'eu', riesgos: {} };
    const ev = (extra = {}) => evaluarNa({ ...base, ...extra });
    prueba('118 · 70 kg · graves → 140 ml a 840 ml/h', () => { const b = ev().bolo; igual(b.volumen, 140); igual(b.ritmo, 840); igual(b.limitadoAlMaximo, false); });
    prueba('Síntomas moderados también indican bolo', () => igual(ev({ sintomas: 1 }).bolo.volumen, 140));
    prueba('75 kg → 150 ml (sin marcar como limitado)', () => { const b = ev({ peso: '75' }).bolo; igual(b.volumen, 150); igual(b.limitadoAlMaximo, false); });
    prueba('80 kg → 150 ml, limitado al máximo', () => { const b = ev({ peso: '80' }).bolo; igual(b.volumen, 150); igual(b.ritmo, 900); igual(b.limitadoAlMaximo, true); });
    prueba('62,4 kg → 125 ml (redondeo)', () => igual(ev({ peso: '62,4' }).bolo.volumen, 125));
    prueba('Peso desconocido → 100 ml a 600 ml/h', () => { const b = ev({ pesoDesconocido: true, peso: '' }).bolo; igual(b.volumen, 100); igual(b.ritmo, 600); });
    prueba('Sin peso → bolo indicado pero sin volumen', () => { const b = ev({ peso: '' }).bolo; igual(b.volumen, null); igual(b.ritmo, null); });
    prueba('Peso 400 kg → se trata como sin peso', () => igual(ev({ peso: '400' }).bolo.volumen, null));
  });

  grupo('Hiponatremia · indicación del bolo (criterio del autor, 13/12/2026)', () => {
    const ev = (na, sintomas, extra = {}) => evaluarNa({ na, peso: '70', sintomas, aguda: false, volemia: 'eu', riesgos: {}, ...extra });
    const motivo = (na, sx, extra) => ev(na, sx, extra).bolo?.motivo ?? null;
    prueba('124,9 sin síntomas → bolo (Na < 125)', () => igual(motivo('124,9', 0), 'profunda'));
    prueba('124 sin síntomas → bolo (Na < 125)', () => igual(motivo('124', 0), 'profunda'));
    prueba('125 sin síntomas → sin bolo', () => igual(motivo('125', 0), null));
    prueba('125 con síntomas moderados → bolo', () => igual(motivo('125', 1), 'moderadaSintomas'));
    prueba('129 con síntomas moderados → bolo', () => igual(motivo('129', 1), 'moderadaSintomas'));
    prueba('129 sin síntomas → sin bolo', () => igual(motivo('129', 0), null));
    prueba('130 con síntomas graves → bolo', () => igual(motivo('130', 2), 'graves'));
    prueba('134 con síntomas graves → bolo', () => igual(motivo('134', 2), 'graves'));
    prueba('130 con síntomas moderados → sin bolo', () => igual(motivo('130', 1), null));
    prueba('134 con síntomas moderados → sin bolo', () => igual(motivo('134', 1), null));
    prueba('135 → no hay hiponatremia (sin bolo)', () => { const r = ev('135', 2); igual(r.estado, 'normal'); igual(r.bolo, undefined); });
    prueba('118 con síntomas graves → motivo: síntomas graves', () => igual(motivo('118', 2), 'graves'));
    prueba('Aguda con descenso > 10, sin síntomas, Na 128 → sin bolo (criterio retirado)', () => igual(motivo('128', 0, { aguda: true, descenso: true }), null));
    prueba('Na 122 · 70 kg · sin síntomas → 140 ml a 840 ml/h, objetivo 126–128', () => { const r = ev('122', 0); igual(r.bolo.volumen, 140); igual(r.bolo.ritmo, 840); igual(r.objetivos.bolo, [126, 128]); });
  });

  grupo('Hiponatremia · objetivos, límites y sobrecorrección', () => {
    const base = { na: '118', peso: '70', sintomas: 2, aguda: false, volemia: 'eu', riesgos: {} };
    const ev = (extra = {}) => evaluarNa({ ...base, ...extra });
    prueba('Objetivo del bolo 122–124', () => igual(ev().objetivos.bolo, [122, 124]));
    prueba('Objetivo a 24 h 124–126', () => igual(ev().objetivos.h24, [124, 126]));
    prueba('Límites 126 a 24 h y 134 a 48 h', () => { const l = ev().limites; igual(l.h24, 126); igual(l.h48, 134); igual(l.sobrecorreccion, 126); });
    prueba('Aguda: sin límites ni objetivo a 24 h', () => { const r = ev({ aguda: true }); igual(r.limites, null); igual(r.objetivos.h24, null); });
    prueba('Sobrecorrección 70 kg: SG 5 % 350 ml/h, total 700 ml, desmopresina si diuresis > 70 ml/h (1 ml/kg/h)', () => igual(ev().sobrecorreccion, { sg5_mlh: 350, total_ml: 700, umbralDiuresis_mlh: 70 }));
    prueba('Sobrecorrección 120 kg: SG 5 % con tope de 500 ml/h; desmopresina si > 100 ml/h (gana el tope de 100)', () => { const s = ev({ peso: '120' }).sobrecorreccion; igual(s.sg5_mlh, 500); igual(s.total_ml, 1200); igual(s.umbralDiuresis_mlh, 100); });
    prueba('Desmopresina con 100 kg: 1 ml/kg/h = 100 ml/h → umbral 100', () => igual(ev({ peso: '100' }).sobrecorreccion.umbralDiuresis_mlh, 100));
    prueba('Desmopresina con 62,4 kg: 62,4 → 62 ml/h (redondeo)', () => igual(ev({ peso: '62,4' }).sobrecorreccion.umbralDiuresis_mlh, 62));
    prueba('Sin peso: sin cifras de sobrecorrección', () => igual(ev({ peso: '' }).sobrecorreccion, null));
    prueba('Hipovolemia 70 kg → fluido isotónico 70–88 ml/h', () => igual(ev({ sintomas: 0, volemia: 'hipo' }).fluidoIsotonico, [70, 88]));
    prueba('Euvolemia: sin fluido isotónico', () => igual(ev({ volemia: 'eu' }).fluidoIsotonico, null));
  });

  grupo('Hiponatremia · cociente de Furst', () => {
    const ev = (na, una, uk, volemia = 'eu') => evaluarNa({ na, peso: '70', sintomas: 0, aguda: false, volemia, riesgos: {}, naOrina: una, kOrina: uk }).furst;
    prueba('(30 + 20) / 120 = 0,42 → 1000 ml/día', () => { const r = ev('120', '30', '20'); cerca(r.cociente, 50 / 120); igual(r.restriccion, 1000); });
    prueba('(50 + 20) / 120 = 0,58 → 500 ml/día', () => igual(ev('120', '50', '20').restriccion, 500));
    prueba('(80 + 40) / 120 = 1 exacto → 500 ml/día', () => igual(ev('120', '80', '40').restriccion, 500));
    prueba('(80 + 40) / 118 = 1,02 → la restricción no basta', () => igual(ev('118', '80', '40').restriccion, null));
    prueba('Falta K en orina → sin cociente', () => igual(ev('120', '30', ''), null));
    prueba('Hipervolemia → sin cociente', () => igual(ev('120', '30', '20', 'hiper'), null));
  });

  grupo('Hiponatremia · seguimiento tras el bolo', () => {
    const base = { na: '118', peso: '70', sintomas: 2, aguda: false, volemia: 'eu', riesgos: {}, bolos: 1 };
    const seg = (extra = {}) => evaluarNa({ ...base, ...extra }).seguimiento;
    prueba('+3 con 1 bolo → repetir (dosis 2 de 3)', () => igual(seg({ naControl: '121' }), { estado: 'repetir', subida: 3, siguienteDosis: 2, alertaBajada: false, alertaSubidaExcesiva: false }));
    prueba('+3 con 3 bolos → máximo alcanzado', () => igual(seg({ naControl: '121', bolos: 3 }).estado, 'maximo'));
    prueba('+4 → objetivo alcanzado', () => igual(seg({ naControl: '122' }).estado, 'alcanzado'));
    prueba('+8 → alcanzado, todavía no sobrecorrección', () => igual(seg({ naControl: '126' }).estado, 'alcanzado'));
    prueba('+9 → sobrecorrección', () => igual(seg({ naControl: '127' }).estado, 'sobrecorreccion'));
    prueba('Alto riesgo, +7 → sobrecorrección (límite 6)', () => igual(seg({ naControl: '125', riesgos: { neo: true } }).estado, 'sobrecorreccion'));
    prueba('Aguda, +12 → alcanzado (sin límite en aguda)', () => igual(seg({ naControl: '130', aguda: true }).estado, 'alcanzado'));
    prueba('Sin bolo indicado (Na 128 sin síntomas) → sin seguimiento', () => igual(seg({ na: '128', sintomas: 0, naControl: '131' }), null));
    prueba('Sin sodio de control → sin seguimiento', () => igual(seg({ naControl: '' }), null));
  });

  grupo('Hiponatremia · textos y avisos del seguimiento', () => {
    const base = { na: '118', peso: '70', sintomas: 2, aguda: true, volemia: 'eu', riesgos: {}, bolos: 1 };
    const seg = (naControl, bolos = 1, extra = {}) => evaluarNa({ ...base, naControl, bolos, ...extra }).seguimiento;
    prueba('Texto: subida 2 → «Subida de 2 mmol/L»', () => igual(textoVariacion(seg('120').subida), 'Subida de 2 mmol/L'));
    prueba('Texto: bajada 3 → «Bajada de 3 mmol/L» y alerta de extracciones', () => { const s = seg('115'); igual(s.subida, -3); igual(textoVariacion(s.subida), 'Bajada de 3 mmol/L'); igual(s.alertaBajada, true); igual(s.alertaSubidaExcesiva, false); });
    prueba('Texto: 0 → «Sin cambios (0 mmol/L)», sin alertas', () => { const s = seg('118'); igual(textoVariacion(s.subida), 'Sin cambios (0 mmol/L)'); igual(s.alertaBajada, false); igual(s.alertaSubidaExcesiva, false); });
    prueba('Texto con decimales: 120,5 → «Subida de 2,5 mmol/L»', () => igual(textoVariacion(seg('120,5').subida), 'Subida de 2,5 mmol/L'));
    prueba('Texto con decimales: 117,5 → «Bajada de 0,5 mmol/L» y alerta', () => { const s = seg('117,5'); igual(textoVariacion(s.subida), 'Bajada de 0,5 mmol/L'); igual(s.alertaBajada, true); });
    prueba('Texto en mEq/L', () => igual(textoVariacion(-3, 'mEq/L'), 'Bajada de 3 mEq/L'));
    prueba('Subida 6 con 1 bolo → sin aviso de subida excesiva', () => igual(seg('124', 1).alertaSubidaExcesiva, false));
    prueba('Subida 6,1 con 1 bolo → aviso de subida excesiva', () => { const s = seg('124,1', 1); igual(s.subida, 6.1); igual(s.alertaSubidaExcesiva, true); });
    prueba('Subida 12 con 2 bolos → sin aviso', () => igual(seg('130', 2).alertaSubidaExcesiva, false));
    prueba('Subida 12,1 con 2 bolos → aviso', () => igual(seg('130,1', 2).alertaSubidaExcesiva, true));
    const ALERTA = 'Atención: El sodio ha bajado tras el bolo. Comprueba que las extracciones son correctas (p. ej., que no se haya extraído del brazo por el que pasa el suero y que se use siempre el mismo método: gasometría o laboratorio) antes de tomar decisiones.';
    const msgs = (naControl, bolos) => { const e = evaluarNa({ ...base, aguda: false, naControl, bolos }); return mensajesSeguimiento(e.seguimiento, e.limite24, e.bolo.volumen, 'mmol/L', bolos); };
    prueba('118 → 115 con 1 bolo, 70 kg: primero la alerta, después «Si las extracciones han sido verificadas…» (dosis 2 de 3, 140 ml)', () => igual(msgs('115', 1), [
      { tipo: 's', texto: ALERTA },
      { tipo: 'w', texto: 'Bajada de 3 mmol/L (objetivo: subida de 4–6). Si las extracciones han sido verificadas, repetir bolo (dosis 2 de 3): 140 ml en 10 min.' }]));
    prueba('118 → 115 con 2 bolos: alerta y después dosis 3 de 3', () => igual(msgs('115', 2), [
      { tipo: 's', texto: ALERTA },
      { tipo: 'w', texto: 'Bajada de 3 mmol/L (objetivo: subida de 4–6). Si las extracciones han sido verificadas, repetir bolo (dosis 3 de 3): 140 ml en 10 min.' }]));
    prueba('118 → 115 con 3 bolos: alerta y máximo de dosis, sin propuesta de repetir', () => igual(msgs('115', 3), [
      { tipo: 's', texto: ALERTA },
      { tipo: 'w', texto: 'Bajada de 3 mmol/L con 3 dosis ya administradas: máximo alcanzado. Reevaluar.' }]));
    prueba('118 → 120 con 1 bolo: texto de siempre, sin condicional ni alerta', () => igual(msgs('120', 1), [
      { tipo: 'w', texto: 'Subida de 2 mmol/L (objetivo: subida de 4–6). Si no mejoran los síntomas, repetir bolo (dosis 2 de 3): 140 ml en 10 min.' }]));
    prueba('Crónica, subida 9 con 1 bolo → sobrecorrección y también aviso de subida excesiva', () => { const s = seg('127', 1, { aguda: false }); igual(s.estado, 'sobrecorreccion'); igual(s.alertaSubidaExcesiva, true); });
  });

  grupo('Unidades de laboratorio (mmol/L · mEq/L)', () => {
    prueba('Na 118 mEq/L = 118 mmol/L', () => igual(aMmolL(118, 'mEq/L'), 118));
    prueba('Na 118 mmol/L = 118 mmol/L', () => igual(aMmolL(118, 'mmol/L'), 118));
    prueba('Divalente: 4 mEq/L = 2 mmol/L (preparado para Ca y Mg)', () => igual(aMmolL(4, 'mEq/L', 2), 2));
    prueba('Unidad desconocida → no válido', () => esNaN(aMmolL(118, 'mg/dL')));
    const base = { na: '118', peso: '70', sintomas: 2, aguda: false, volemia: 'eu', riesgos: {}, naOrina: '80', kOrina: '40', naControl: '121', bolos: 1 };
    prueba('El módulo da el mismo resultado en mmol/L y en mEq/L', () =>
      igual(evaluarNa({ ...base, unidad: 'mEq/L' }), evaluarNa({ ...base, unidad: 'mmol/L' })));
    prueba('Sin unidad se asume mmol/L', () => igual(evaluarNa(base), evaluarNa({ ...base, unidad: 'mmol/L' })));
  });

  grupo('¿Qué está pasando aquí? (dosis de una perfusión ya puesta)', () => {
    const dp = (id, cantidad, unidad, volumen, mlh, peso = '') => dosisPerfusion(F(id), { cantidad, unidad, volumen, mlh, peso });
    prueba('Cifras significativas: 16 · 0,267 · 0,0056 · 229 · 3,81 · 0', () => {
      igual(fmtSig(16), '16'); igual(fmtSig(0.266667), '0,267'); igual(fmtSig(0.0056), '0,0056');
      igual(fmtSig(228.5714), '229'); igual(fmtSig(3.809524), '3,81'); igual(fmtSig(0), '0');
    });
    prueba('Unidades de cantidad de la dopamina: mg, mcg y ampollas de 200 mg/5 ml', () => {
      const u = unidadesCantidad(F('dopa'));
      igual(u.map(x => x.id), ['mg', 'mcg', 'p0']); igual(u[2].etiqueta, 'ampollas de 200 mg/5 ml');
      igual(u[0].aBase, 1000); igual(u[2].aBase, 200000); igual(u[2].ml, 5);
    });
    prueba('Unidades de cantidad de la insulina: UI y envases (sin mg)', () => igual(unidadesCantidad(F('ins')).map(x => x.id), ['UI', 'p0']));
    prueba('Dopamina 400 mg en 250 ml a 10 ml/h, 70 kg → 16 mg/h · 0,267 mg/min · 229 mcg/kg/h · 3,81 mcg/kg/min', () => {
      const r = dp('dopa', '400', 'mg', '250', '10', '70');
      igual(r.estado, 'ok'); cerca(r.c, 1600, 'c ');
      cerca(r.absoluta.h, 16, 'mg/h '); cerca(r.absoluta.min, 16 / 60, 'mg/min '); igual(r.absoluta.unidad, 'mg');
      cerca(r.relativa.h, 16000 / 70, 'mcg/kg/h '); cerca(r.relativa.min, 16000 / 70 / 60, 'mcg/kg/min '); igual(r.relativa.unidad, 'mcg');
      cerca(r.dosis, 3.80952381, 'dosis ', 1e-6); igual(r.rango, 'ok'); igual(r.tramo, 1);
    });
    prueba('Dopamina con 2 ampollas de 200 mg en 250 ml: igual que 400 mg y 10 ml de fármaco', () => {
      const r = dp('dopa', '2', 'p0', '250', '10', '70');
      cerca(r.c, 1600); igual(r.volumenFarmaco_ml, 10); igual(r.excedeVolumen, false);
    });
    prueba('Dopamina 400.000 mcg escritos en mcg: misma concentración', () => cerca(dp('dopa', '400000', 'mcg', '250', '10', '70').c, 1600));
    prueba('Dopamina 200 mg en 500 ml a 30 ml/h, 80 kg → 12 mg/h · 0,2 mg/min · 150 mcg/kg/h · 2,5 mcg/kg/min (dopaminérgico)', () => {
      const r = dp('dopa', '200', 'mg', '500', '30', '80');
      cerca(r.absoluta.h, 12); cerca(r.absoluta.min, 0.2); cerca(r.relativa.h, 150); cerca(r.relativa.min, 2.5);
      cerca(r.dosis, 2.5); igual(r.tramo, 0); igual(r.rango, 'ok');
    });
    prueba('Dopamina 400 mg/250 ml a 100 ml/h, 50 kg → 53,3 mcg/kg/min: por encima del límite (informa, no bloquea)', () => {
      const r = dp('dopa', '400', 'mg', '250', '100', '50');
      igual(r.estado, 'ok'); cerca(r.dosis, 160000 / 50 / 60, '', 1e-9); igual(r.rango, 'limite'); igual(r.tramo, 2);
    });
    prueba('Dopamina 400 mg/250 ml a 1,3125 ml/h, 70 kg → 0,5 mcg/kg/min: fuera del rango habitual', () => {
      const r = dp('dopa', '400', 'mg', '250', '1,3125', '70'); cerca(r.dosis, 0.5); igual(r.rango, 'fuera');
    });
    prueba('Sin peso: da la dosis absoluta, pero no la relativa ni el rango', () => {
      const r = dp('dopa', '400', 'mg', '250', '10', '');
      igual(r.estado, 'ok'); cerca(r.absoluta.h, 16); igual(r.relativa, null); esNaN(r.dosis); igual(r.rango, null); igual(r.tramo, -1);
    });
    prueba('Peso inválido → incompleto', () => igual(dp('dopa', '400', 'mg', '250', '10', '0').estado, 'incompleto'));
    prueba('Volumen 0 → campo inválido', () => { const r = dp('dopa', '400', 'mg', '0', '10', '70'); igual(r.estado, 'incompleto'); igual(r.campos.volumen, 'invalido'); });
    prueba('Ritmo vacío → incompleto', () => { const r = dp('dopa', '400', 'mg', '250', '', '70'); igual(r.estado, 'incompleto'); igual(r.campos.mlh, 'vacio'); });
    prueba('Unidad de cantidad desconocida → incompleto', () => igual(dp('dopa', '400', 'xx', '250', '10', '70').estado, 'incompleto'));
    prueba('10 ampollas (50 ml) en 30 ml: avisa de que no caben', () => igual(dp('dopa', '10', 'p0', '30', '10', '70').excedeVolumen, true));
    prueba('Noradrenalina 8 mg en 100 ml a 4,2 ml/h, 70 kg → 0,336 mg/h · 0,0056 mg/min · 4,8 mcg/kg/h · 0,08 mcg/kg/min', () => {
      const r = dp('nora', '8', 'mg', '100', '4,2', '70');
      cerca(r.absoluta.h, 0.336); cerca(r.absoluta.min, 0.0056); cerca(r.relativa.h, 4.8); cerca(r.relativa.min, 0.08); cerca(r.dosis, 0.08);
    });
    prueba('Amiodarona 900 mg en 500 ml a 20 ml/h → 36 mg/h (dosis en mg/h)', () => {
      const r = dp('amio', '900', 'mg', '500', '20', '70'); cerca(r.dosis, 36); cerca(r.absoluta.h, 36); cerca(r.relativa.h, 36000 / 70);
    });
    prueba('Insulina 50 UI en 50 ml a 5 ml/h, 70 kg → 5 UI/h (sin pasar a mg)', () => {
      const r = dp('ins', '50', 'UI', '50', '5', '70');
      igual(r.absoluta.unidad, 'UI'); cerca(r.absoluta.h, 5); cerca(r.absoluta.min, 5 / 60); igual(r.relativa.unidad, 'UI'); cerca(r.relativa.h, 5 / 70); cerca(r.dosis, 5);
    });
    prueba('Coincide con el cálculo inverso de la calculadora en todas las diluciones de la biblioteca', () => {
      for (const x of LIB.farmacos.filter(x => !x.modulo)) x.diluciones.forEach((d, i) => {
        const a = calcular(x, { dilucion: i, peso: '70', valor: '7', modo: 'ritmo' }).dosis;
        const b = dosisPerfusion(x, { cantidad: String(d.cantidad).replace('.', ','), unidad: d.unidad, volumen: String(d.volumenFinal_ml), mlh: '7', peso: '70' }).dosis;
        cerca(b, a, `${x.nombre} · ${d.nombre}: `, 1e-9);
      });
    });
  });

  grupo('Aviso importante: se acepta cada vez que se abre la app', () => {
    prueba('Al abrir la app → se muestra', () => igual(debeMostrarAviso({ tipo: 'carga' }), true));
    prueba('Restaurada de memoria (pageshow, persisted) → se muestra', () => igual(debeMostrarAviso({ tipo: 'pageshow', persisted: true }), true));
    prueba('Carga normal (pageshow sin persisted) → no se repite', () => igual(debeMostrarAviso({ tipo: 'pageshow', persisted: false }), false));
    prueba('Cambiar de pestaña (visibilitychange) → no se muestra', () => igual(debeMostrarAviso({ tipo: 'visibilitychange' }), false));
    prueba('Se muestra aunque quede la aceptación antigua guardada', () => {
      let antes = null; try { antes = localStorage.getItem(CLAVE_AVISO_ANTIGUA); localStorage.setItem(CLAVE_AVISO_ANTIGUA, '2026-12-13.2'); } catch (e) { }
      try { igual(debeMostrarAviso({ tipo: 'carga' }), true); }
      finally { try { if (antes === null) localStorage.removeItem(CLAVE_AVISO_ANTIGUA); else localStorage.setItem(CLAVE_AVISO_ANTIGUA, antes); } catch (e) { } }
    });
    if (PWA) {
      prueba('index.html: el aviso empieza visible y «Entrar» desactivado', () => {
        if (!/<div class="ov" id="ov">/.test(PWA.html)) throw new Fallo('el aviso empieza oculto');
        if (!/<button id="ok" type="button" disabled>/.test(PWA.html)) throw new Fallo('«Entrar» no empieza desactivado');
      });
      prueba('ui.js no guarda la aceptación del aviso', () => {
        const t = PWA.estado['js/ui.js']?.texto || '';
        if (!t) throw new Fallo('no se pudo leer ui.js');
        if (/guardar\(\s*'si-aviso'|setItem\(\s*CLAVE_AVISO_ANTIGUA|setItem\(\s*'si-aviso'/.test(t)) throw new Fallo('se guarda la aceptación');
      });
    }
  });

  if (PWA) grupo('Sin conexión (instalación y caché)', () => {
    const M = PWA.manifest, A = PWA.archivos;
    const ruta = (desde, rel) => new URL(rel, 'https://x/' + desde).pathname.slice(1);
    prueba('El manifiesto se lee', () => igual(!!M, true));
    prueba('Nombre, inicio y modo de pantalla', () => {
      igual(M.name, 'PerfuCalc'); igual(M.start_url, './'); igual(M.scope, './'); igual(M.display, 'standalone'); igual(M.lang, 'es');
    });
    prueba('Iconos de 192 y 512 px, y uno adaptable (maskable)', () => {
      const t = M.icons.map(i => i.sizes); if (!t.includes('192x192') || !t.includes('512x512')) throw new Fallo(t.join(', '));
      if (!M.icons.some(i => i.purpose === 'maskable')) throw new Fallo('falta el icono maskable');
    });
    prueba('Los iconos del manifiesto existen, son PNG y están en la caché', () => {
      for (const i of M.icons) {
        if (!PWA.estado[i.src]?.ok || !PWA.estado[i.src].tipo.includes('png')) throw new Fallo(i.src);
        if (!A.includes(i.src)) throw new Fallo(`${i.src} no está en ARCHIVOS`);
      }
    });
    prueba('La versión de la app tiene tres números (mayor.menor.revisión)', () => {
      if (!/^\d+\.\d+\.\d+$/.test(VERSION_APP)) throw new Fallo(VERSION_APP);
    });
    prueba('La versión de sw.js coincide con js/version.js', () => {
      const v = PWA.swTexto.match(/const VERSION = '([^']+)'/)?.[1]; igual(v, VERSION_APP, 'sw.js: ');
    });
    prueba('Todos los archivos de la caché existen', () => {
      if (!A.length) throw new Fallo('no se ha podido leer ARCHIVOS en sw.js');
      const mal = A.filter(r => !PWA.estado[r]?.ok); if (mal.length) throw new Fallo(mal.join(', '));
    });
    prueba('La caché incluye la página, la biblioteca y las pruebas', () => {
      for (const r of ['./', 'index.html', 'datos/biblioteca.json', 'pruebas/index.html', 'pruebas/pruebas.js', 'manifest.webmanifest'])
        if (!A.includes(r)) throw new Fallo(r);
    });
    prueba('Cada módulo JS importado está en la caché', () => {
      const falta = [];
      for (const r of A.filter(r => r.endsWith('.js')))
        for (const [, imp] of PWA.estado[r].texto.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) { const x = ruta(r, imp); if (!A.includes(x)) falta.push(`${x} (desde ${r})`); }
      if (falta.length) throw new Fallo(falta.join(', '));
    });
    prueba('Cada archivo local que enlaza index.html está en la caché', () => {
      const falta = [];
      for (const [, u] of PWA.html.matchAll(/(?:href|src)="([^"#]+)"/g)) if (!/^[a-z]+:/i.test(u) && !A.includes(ruta('index.html', u))) falta.push(u);
      if (falta.length) throw new Fallo(falta.join(', '));
    });
    prueba('Ningún recurso externo en la página (funciona sin internet)', () => {
      const ext = [...PWA.html.matchAll(/<(?:link|script)[^>]+(?:href|src)="(https?:[^"]+)"/g)].map(x => x[1]);
      if (ext.length) throw new Fallo(ext.join(', '));
    });
  });
}

/* =========================================================== */
export function ejecutar() {
  const res = [];
  for (const g of casos) {
    G = [];
    try { g.fn(); } catch (e) { G.push({ nombre: 'Definición del grupo', fn: () => { throw e; } }); }
    const items = G.map(t => {
      try { t.fn(); return { nombre: t.nombre, ok: true }; }
      catch (e) { return { nombre: t.nombre, ok: false, error: e instanceof Fallo ? e.message : `Error: ${e.message}` }; }
    });
    res.push({ grupo: g.nombre, items });
  }
  return res;
}
