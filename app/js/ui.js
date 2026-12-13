/* PerfuCalc · Interfaz
   Solo recoge datos y pinta lo que devuelven el motor (motor.js, hiponatremia.js) y la biblioteca (datos/biblioteca.json). */

import { fmt as f, fmtCampo, num, calcular, tramoActivo, instruccion, etiquetaPresentacion, fmtSig, unidadesCantidad, dosisPerfusion, convertir, textoPresentacionUnica, dilucionInicial, cambiarModoDilucion, dilucionActiva, DILUYENTES } from './motor.js';
import { evaluarNa, RIESGOS, UNIDADES_ION, mensajesSeguimiento } from './hiponatremia.js';
import { validarBiblioteca } from './validar-biblioteca.js';
import { VERSION_APP } from './version.js';
import { debeMostrarAviso, CLAVE_AVISO_ANTIGUA } from './aviso.js';

const $ = id => document.getElementById(id);
// Se abre desde arriba (para leerlo entero) con el foco en la casilla, sin desplazar.
const abrirAviso = () => { document.querySelector('.aviso').scrollTop = 0; $('acepto').focus({ preventScroll: true }); };
// Aviso importante: se muestra cada vez que se abre la app, con la casilla desmarcada y «Entrar» desactivado. No se guarda la aceptación.
const mostrarAviso = () => { $('acepto').checked = false; $('ok').disabled = true; $('ov').hidden = false; abrirAviso(); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const wide = () => matchMedia('(min-width:860px)').matches;
const view = v => { document.body.className = 'v-' + v; if (!wide()) scrollTo(0, 0); };

let LIB, D;
const S = { drug: 'nora', dl: null, w: '70', dose: '0,1', rate: '', mode: 'dosis', ok: false, last: null };
const get = () => D.find(x => x.id === S.drug);
// Estado de la dilución (estándar o personalizada) del fármaco abierto; se rehace al cambiar de fármaco o al limpiar.
const dl = x => { if (!S.dl || S.dl.drug !== x.id) S.dl = { ...dilucionInicial(x), drug: x.id }; return S.dl; };
const DILUYENTE_T = { 'SF 0,9 %': 'Suero fisiológico 0,9 %', 'SG 5 %': 'Suero glucosado 5 %' };

/* ---------- Lista de fármacos ---------- */

function list() {
  const q = norm($('q').value.trim());
  const r = D.filter(x => !q || norm(x.nombre + ' ' + x.busqueda).includes(q));
  $('list').innerHTML = r.length
    ? r.map(x => `<button class="drug" role="listitem" data-id="${esc(x.id)}" aria-pressed="${x.id === S.drug}"><span>${esc(x.nombre)}<small>${esc(x.unidadDosis)}</small></span>${x.altoRiesgo ? '<span class="risk">Alto riesgo</span>' : ''}</button>`).join('')
    : '<p class="none">Ningún fármaco coincide con la búsqueda.</p>';
}

/* ---------- Calculadora de perfusión ---------- */

function calc() {
  if (S.drug === 'qpa') { modQpa(); return; }
  const x = get();
  if (!x) { $('calc').innerHTML = '<p class="empty">Elige un fármaco para empezar.</p>'; return; }
  if (x.modulo === 'hiponatremia') { modNa(); return; }
  const R = S.mode === 'ritmo', porKg = x.unidadDosis.includes('/kg');
  const E = dl(x), P = E.modo === 'personal', dEst = x.diluciones[E.dil];
  $('calc').innerHTML = `
  <div class="bar"><button type="button" id="back">← Cambiar fármaco</button><button type="button" id="clear">Limpiar datos</button></div>
  <div class="head"><h2>${esc(x.nombre.toUpperCase())}</h2>${x.altoRiesgo ? '<span class="risk">Alto riesgo</span>' : ''}</div>
  ${x.presentaciones.length > 1
    ? `<div class="step"><label for="pres">Presentación</label><select id="pres">${E.pres === null ? '<option value="" selected>Elige la presentación</option>' : ''}${x.presentaciones.map((p, i) => `<option value="${i}"${i === E.pres ? ' selected' : ''}>${esc(etiquetaPresentacion(p))}</option>`).join('')}</select></div>`
    : `<p class="pres">${esc(textoPresentacionUnica(x.presentaciones[0]))}</p>`}
  ${x.efecto ? `<p class="fx">${esc(x.efecto.texto)}</p>` : ''}
  ${x.avisos.length ? `<ul class="notes">${x.avisos.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <div class="step"><h3>Dilución</h3>
    <div class="seg"><button type="button" data-dm="estandar" aria-pressed="${!P}">Concentración estándar<small>${x.diluciones.length > 1 ? `${x.diluciones.length} opciones` : `${f(dEst.cantidad)} ${esc(dEst.unidad)} en ${f(dEst.volumenFinal_ml)} ml`}</small></button><button type="button" data-dm="personal" aria-pressed="${P}">Personalizar<small>Cantidad y volumen a medida</small></button></div>
    ${!P && x.diluciones.length > 1 ? `<div class="seg" style="margin-top:10px">${x.diluciones.map((d, i) => `<button type="button" data-dil="${i}" aria-pressed="${i === E.dil}">${esc(d.nombre)}<small>${f(d.cantidad)} ${esc(d.unidad)} en ${f(d.volumenFinal_ml)} ml</small></button>`).join('')}</div>` : ''}
    <div class="pair" style="margin-top:12px">
      <div><label for="dc">Cantidad de fármaco</label><div class="unit"><input id="dc" inputmode="decimal" autocomplete="off" value="${esc(E.cant)}"${P ? '' : ' readonly'}><b>${esc(dEst.unidad)}</b></div><div class="msg" id="dcm"></div></div>
      <div><label for="dv">${dEst.envase === 'jeringa' ? 'Volumen final de la jeringa' : 'Volumen de suero (volumen final)'}</label><div class="unit"><input id="dv" inputmode="decimal" autocomplete="off" value="${esc(E.vol)}"${P ? '' : ' readonly'}><b>ml</b></div><div class="msg" id="dvm"></div></div>
    </div>
    ${P ? `<div style="margin-top:12px"><label for="dd">Diluyente</label><select id="dd">${DILUYENTES.map(v => `<option value="${esc(v)}"${v === E.diluyente ? ' selected' : ''}>${esc(DILUYENTE_T[v] || v)}</option>`).join('')}</select></div>
      <p class="msg w">Dilución personalizada: comprueba la compatibilidad y la estabilidad de la mezcla.</p>`
      : `<p class="msg w">${dEst.verificada === true ? '' : 'Dilución estándar sin verificar (datos de ejemplo).'} ${esc(DILUYENTE_T[dEst.diluyente] || dEst.diluyente)}.</p>`}
  </div>
  <div class="step pair">
    ${porKg ? `<div><label for="w">Peso del paciente</label><div class="unit"><input id="w" inputmode="decimal" autocomplete="off" value="${esc(S.w)}"><b>kg</b></div><div class="msg" id="wm"></div></div>` : ''}
    <div><label for="val">${R ? 'Ritmo actual de la bomba' : 'Dosis prescrita'}</label><div class="unit"><input id="val" inputmode="decimal" autocomplete="off" value="${esc(R ? S.rate : S.dose)}"><select id="mode" aria-label="Calcular a partir de"><option value="dosis"${R ? '' : ' selected'}>${esc(x.unidadDosis)}</option><option value="ritmo"${R ? ' selected' : ''}>ml/h</option></select></div><div class="msg" id="dm"></div></div>
  </div>
  <div id="out"></div>`;
  result();
}

function result() {
  const x = get(), E = dl(x), R = S.mode === 'ritmo';
  const A = dilucionActiva(x, E);
  if (A.personalizada) {
    const m = (c, k, t) => { $(k).textContent = c === 'invalido' ? t : ''; $(k).className = 'msg' + (c === 'invalido' ? ' s' : ''); };
    m(A.campos.cant, 'dcm', 'Introduce una cantidad válida.'); m(A.campos.vol, 'dvm', 'Introduce un volumen válido.');
  }
  if (A.estado === 'incompleto') {
    S.last = null; $('dm').textContent = ''; $('dm').className = 'msg';
    $('out').innerHTML = `<div class="res"><div class="k">${R ? 'Dosis administrada' : 'Ritmo de la bomba'}</div><div class="big">— <span>${R ? esc(x.unidadDosis) : 'ml/h'}</span></div><p>Completa la cantidad de fármaco y el volumen de la mezcla.</p></div>`;
    return;
  }
  const d = A.dil;
  const r = calcular(x, { dilucion: E.dil, dil: d, peso: S.w, valor: R ? S.rate : S.dose, modo: S.mode });
  const U = r.unidad, u = x.unidadDosis, pu = U.base + '/h', c = r.c, mx = r.maxHabitual;
  const min = x.rangoHabitual.min, duro = x.limiteDuro.max;
  const { dosis: dose, mlh, porHora: perH } = r, w = r.peso?.kg;

  // Mensajes de los campos
  if ($('wm')) {
    const e = r.peso.estado;
    $('wm').textContent = e === 'invalido' ? 'Introduce un peso válido.' : e === 'raro' ? 'Peso fuera de lo habitual: compruébalo.' : '';
    $('wm').className = 'msg' + (e === 'invalido' ? ' s' : e === 'raro' ? ' w' : '');
  }
  let dm = '', dc = '';
  if (r.valor === 'invalido') { dm = R ? 'Introduce un ritmo válido.' : 'Introduce una dosis válida.'; dc = ' s'; }
  else if (r.rango === 'limite') { dm = R ? `La dosis resultante supera el límite de seguridad (${f(duro)} ${u}).` : `Supera el límite de seguridad (${f(duro)} ${u}).`; dc = ' s'; }
  else if (r.rango === 'fuera') { dm = `${R ? 'Dosis resultante fuera' : 'Fuera'} del rango habitual (${f(min)}–${f(mx)} ${u}).`; dc = ' w'; }
  $('dm').textContent = dm; $('dm').className = 'msg' + dc;

  // Estado equivalente al del prototipo: '' ok · 'w' fuera de rango · 's' límite · 'none' incompleto
  const st = { incompleto: 'none', limite: 's', fueraRango: 'w', ok: '' }[r.estado];
  const okv = st !== 'none' && isFinite(dose) && isFinite(mlh);
  S.last = okv ? { dose, mlh } : null;
  const dp = mlh < 1 ? 2 : 1, ddp = dose < 1 ? 3 : 2;
  const rate = R ? (okv ? f(mlh, 2) : null) : ((st === '' || (st === 'w' && S.ok)) && okv ? f(mlh, dp) : null);

  const steps = st === 'none' ? '' : R
    ? `<li>Dosis horaria: ${f(mlh, 2)} ml/h × ${f(c, 3)} ${esc(U.base)}/ml = <code>${f(perH, 2)} ${esc(pu)}</code></li>
      ${U.porKg || U.porMin ? `<li>Dosis: ${f(perH, 2)} ${esc(pu)}${U.porKg ? ` ÷ ${f(w, 1)} kg` : ''}${U.porMin ? ' ÷ 60 min' : ''} = <code>${f(dose, ddp)} ${esc(u)}</code></li>` : ''}`
    : `<li>Dosis horaria: ${f(dose, 3)} ${esc(u)}${U.porKg ? ` × ${f(w, 1)} kg` : ''}${U.porMin ? ' × 60 min' : ''} = <code>${f(perH, 2)} ${esc(pu)}</code></li>
      <li>Ritmo: ${f(perH, 2)} ${esc(pu)} ÷ ${f(c, 3)} ${esc(U.base)}/ml = <code>${f(mlh, dp)} ml/h</code></li>`;

  const ins = E.pres === null ? { error: 'Elige la presentación para ver cómo se prepara.' } : instruccion(x, E.pres, d, rate);
  const prepHtml = ins.error ? `<p class="v">${esc(ins.error)}</p>`
    : `<p class="v">${esc(ins.orden)}</p>${ins.nota ? `<p>${esc(ins.nota)}</p>` : ''}${ins.pie ? `<p class="fn">${esc(ins.pie)}</p>` : ''}`;
  const how = `<div class="prep"><h3>Instrucción para enfermería</h3>${prepHtml}</div>
  <div class="how" style="margin-top:12px"><h3>Cómo se ha calculado</h3><ol>
    <li>Concentración: ${f(d.cantidad)} ${esc(d.unidad)} ÷ ${f(d.volumenFinal_ml)} ml = <code>${f(c, 3)} ${esc(U.base)}/ml</code></li>${steps}</ol></div>`;

  let box;
  if (R) {
    if (st === 'none') box = `<div class="res"><div class="k">Dosis administrada</div><div class="big">— <span>${esc(u)}</span></div><p>Completa ${U.porKg ? 'el peso y ' : ''}el ritmo de la bomba.</p></div>`;
    else box = `<div class="res ${st || 'ok'}"><div class="k">Dosis administrada${st === 's' ? ' · por encima del límite de seguridad' : st === 'w' ? ' · fuera del rango habitual' : ''}</div><div class="big">${f(dose, ddp)}<span>${esc(u)}</span></div><p>${f(mlh, 2)} ml/h${U.porKg ? ` · ${f(w, 1)} kg` : ''} · ${esc(d.nombre)} (${f(c, 3)} ${esc(U.base)}/ml)</p></div>`;
  } else {
    if (st === 's') box = `<div class="res s"><div class="k">Cálculo bloqueado</div><p>La dosis introducida supera el máximo de seguridad de este fármaco. Revisa la prescripción y la unidad (${esc(u)}).</p></div>`;
    else if (st === 'none') box = `<div class="res"><div class="k">Ritmo de la bomba</div><div class="big">— <span>ml/h</span></div><p>Completa ${U.porKg ? 'el peso y ' : ''}la dosis.</p></div>`;
    else if (st === 'w' && !S.ok) box = `<div class="res w"><div class="k">Revisa la dosis antes de ver el ritmo</div><p>${f(dose, 3)} ${esc(u)} está fuera del rango habitual (${f(min)}–${f(mx)}). Comprueba la prescripción y la unidad.</p><button type="button" id="conf">He comprobado la dosis</button></div>`;
    else box = `<div class="res ${st === 'w' ? 'w' : 'ok'}"><div class="k">Ritmo de la bomba${st === 'w' ? ' · dosis fuera de rango, confirmada' : ''}</div><div class="big">${f(mlh, dp)}<span>ml/h</span></div><p>${f(dose, 3)} ${esc(u)}${U.porKg ? ` · ${f(w, 1)} kg` : ''} · ${esc(d.nombre)} (${f(c, 3)} ${esc(U.base)}/ml)</p>${mlh < 1 ? '<p>Ritmo muy bajo: valora una dilución más concentrada.</p>' : ''}</div>`;
  }

  let tiers = '';
  const tr = x.efecto?.tramos;
  if (tr) {
    const on = okv ? tramoActivo(x, dose) : -1;
    tiers = `<div class="tiers" style="grid-template-columns:repeat(${tr.length},minmax(0,1fr))" aria-label="Efecto según la dosis">${tr.map((t, i) => `<div class="${i === on ? 'on' : ''}"><b>${esc(t.nombre)}</b>${esc(t.rango)} ${esc(u)}</div>`).join('')}</div>`;
  }
  $('out').innerHTML = box + tiers + how;
}

/* ---------- «¿Qué está pasando aquí?»: dosis de una perfusión ya puesta ---------- */

const qpaInit = (f = '') => ({ f, cant: '', u: '', vol: '', mlh: '' });
S.qpa = qpaInit();
const qx = () => D.find(x => x.id === S.qpa.f && !x.modulo);

function modQpa() {
  const Q = S.qpa, x = qx();
  const U = x ? unidadesCantidad(x) : [];
  if (x && !U.some(u => u.id === Q.u)) Q.u = U[0].id;
  const porKg = x?.unidadDosis.includes('/kg');
  $('calc').innerHTML = `
  <div class="bar"><button type="button" id="back">← Inicio</button><button type="button" id="clear">Limpiar datos</button></div>
  <div class="head"><h2>¿QUÉ ESTÁ PASANDO AQUÍ?</h2></div>
  <p class="fx">Para una perfusión que ya está puesta: con lo que lleva la mezcla y el ritmo de la bomba, calcula la dosis que recibe el paciente.</p>
  <div class="step"><label for="qf">Fármaco</label><select id="qf"><option value="">Elige el fármaco</option>${D.filter(d => !d.modulo).map(d => `<option value="${esc(d.id)}"${d.id === Q.f ? ' selected' : ''}>${esc(d.nombre)}</option>`).join('')}</select></div>
  ${x ? `
  ${x.altoRiesgo ? '<p class="qrisk"><span class="risk">Alto riesgo</span></p>' : ''}
  ${x.efecto ? `<p class="fx">${esc(x.efecto.texto)}</p>` : ''}
  ${x.avisos.length ? `<ul class="notes">${x.avisos.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  <div class="step">
    <div><label for="qc">Cantidad de fármaco en la mezcla</label><div class="unit"><input id="qc" inputmode="decimal" autocomplete="off" value="${esc(Q.cant)}"><select id="qu" aria-label="Unidad de la cantidad">${U.map(u => `<option value="${u.id}"${u.id === Q.u ? ' selected' : ''}>${esc(u.etiqueta)}</option>`).join('')}</select></div><div class="msg" id="qcm"></div></div>
  </div>
  <div class="step pair">
    <div><label for="qv">Volumen total de la mezcla</label><div class="unit"><input id="qv" inputmode="decimal" autocomplete="off" value="${esc(Q.vol)}"><b>ml</b></div><div class="msg" id="qvm"></div></div>
    <div><label for="qr">Ritmo de la bomba</label><div class="unit"><input id="qr" inputmode="decimal" autocomplete="off" value="${esc(Q.mlh)}"><b>ml/h</b></div><div class="msg" id="qrm"></div></div>
  </div>
  <div class="step pair">
    <div><label for="w">Peso del paciente${porKg ? '' : ' (opcional)'}</label><div class="unit"><input id="w" inputmode="decimal" autocomplete="off" value="${esc(S.w)}"><b>kg</b></div><div class="msg" id="wm"></div></div>
    <div></div>
  </div>
  <div id="qout"></div>` : '<p class="empty">Elige el fármaco de la perfusión.</p>'}`;
  if (x) qpaOut();
}

function qpaOut() {
  const Q = S.qpa, x = qx(), u = x.unidadDosis;
  const r = dosisPerfusion(x, { cantidad: Q.cant, unidad: Q.u, volumen: Q.vol, mlh: Q.mlh, peso: S.w });
  const uc = unidadesCantidad(x).find(v => v.id === Q.u), porKg = r.unidad.porKg;
  const msg = (id, t, c = '') => { $(id).textContent = t; $(id).className = 'msg' + c; };
  msg('qcm', r.campos.cantidad === 'invalido' ? 'Introduce una cantidad válida.' : '', ' s');
  msg('qrm', r.campos.mlh === 'invalido' ? 'Introduce un ritmo válido.' : '', ' s');
  const pe = r.peso.estado;
  msg('wm', pe === 'invalido' ? 'Introduce un peso válido.' : pe === 'raro' ? 'Peso fuera de lo habitual: compruébalo.' : pe === 'vacio' ? (porKg ? `Necesario para la dosis en ${u}.` : 'Solo para la dosis por kg.') : '', pe === 'invalido' ? ' s' : pe === 'raro' ? ' w' : '');
  if (r.campos.volumen === 'invalido') msg('qvm', 'Introduce un volumen válido.', ' s');
  else if (r.excedeVolumen) msg('qvm', `${f(r.volumenFarmaco_ml, 2)} ml de fármaco no caben en ${Q.vol} ml: revisa la cantidad y el volumen.`, ' s');
  else if (r.volumenFarmaco_ml) msg('qvm', `Lleva ${f(r.volumenFarmaco_ml, 2)} ml de fármaco. Si no se sacaron del suero, súmalos al volumen.`);
  else msg('qvm', 'Suero más fármaco, tal como está en la bomba.');

  // Tramos de efecto (p. ej., dopamina): siempre visibles; se resalta el de la dosis cuando se conoce.
  const tr = x.efecto?.tramos;
  const tiers = tr ? `<div class="tiers" style="grid-template-columns:repeat(${tr.length},minmax(0,1fr))" aria-label="Efecto según la dosis">${tr.map((t, i) => `<div class="${i === r.tramo ? 'on' : ''}"><b>${esc(t.nombre)}</b>${esc(t.rango)} ${esc(u)}</div>`).join('')}</div>` : '';

  if (r.estado === 'incompleto') {
    $('qout').innerHTML = `<div class="res"><div class="k">Dosis que recibe el paciente</div><div class="big">— <span>${esc(u)}</span></div><p>Completa la cantidad, el volumen, el ritmo${porKg ? ' y el peso' : ''}.</p></div>` + tiers;
    return;
  }
  const A = r.absoluta, R = r.relativa, ua = A.unidad, ur = R?.unidad ?? (ua === 'mg' ? 'mcg' : ua);
  const st = { limite: 's', fuera: 'w', ok: 'ok' }[r.rango] || 'ok';
  const min = x.rangoHabitual.min, max = x.rangoHabitual.max, duro = x.limiteDuro.max;
  const cMost = r.c * (convertir(r.unidad.base, ua) || 1);
  const cant = `${Q.cant} ${uc.etiqueta}`;
  const kg = r.peso.kg;
  const big = isFinite(r.dosis)
    ? `<div class="big">${fmtSig(r.dosis)}<span>${esc(u)}</span></div>`
    : `<div class="big">${fmtSig(A.h)}<span>${esc(ua)}/h</span></div>`;
  const aviso = r.rango === 'limite' ? `Por encima del límite de seguridad (${f(duro)} ${esc(u)}). Comprueba la mezcla, el ritmo y la prescripción.`
    : r.rango === 'fuera' ? `Fuera del rango habitual (${f(min)}–${f(max)} ${esc(u)}).`
    : !isFinite(r.dosis) ? `Añade el peso para ver la dosis en ${esc(u)} y compararla con el rango habitual.` : '';
  const box = `<div class="res ${st}"><div class="k">Dosis que recibe el paciente${r.rango === 'limite' ? ' · por encima del límite de seguridad' : r.rango === 'fuera' ? ' · fuera del rango habitual' : ''}</div>${big}
    <p>${f(num(Q.mlh), 3)} ml/h · ${esc(cant)} en ${f(num(Q.vol), 2)} ml (${fmtSig(cMost)} ${esc(ua)}/ml)${isFinite(kg) ? ` · ${f(kg, 1)} kg` : ''}</p>${aviso ? `<p>${aviso}</p>` : ''}</div>`;

  const marca = un => un === u ? ' class="on"' : '';
  const celda = (val, un) => `<div${marca(un)}><span>${esc(un)}</span><b>${isFinite(val) ? fmtSig(val) : '—'}</b></div>`;
  const tabla = `<div class="qtab" aria-label="Dosis en otras unidades">
    <h3>Absoluta</h3>${celda(A.h, ua + '/h')}${celda(A.min, ua + '/min')}
    <h3>Relativa al peso${isFinite(kg) ? ` (${f(kg, 1)} kg)` : ''}</h3>${R ? celda(R.h, ur + '/kg/h') + celda(R.min, ur + '/kg/min') : `<p class="qsin">Añade el peso para verla.</p>`}
  </div>`;

  const how = `<div class="how"><h3>Cómo se ha calculado</h3><ol>
    <li>Concentración: ${esc(cant)}${uc.ml ? ` (${fmtSig(num(Q.cant) * uc.aBase * (convertir(r.unidad.base, ua) || 1))} ${esc(ua)})` : ''} ÷ ${f(num(Q.vol), 2)} ml = <code>${fmtSig(cMost)} ${esc(ua)}/ml</code></li>
    <li>Por hora: ${f(num(Q.mlh), 3)} ml/h × ${fmtSig(cMost)} ${esc(ua)}/ml = <code>${fmtSig(A.h)} ${esc(ua)}/h</code>; ÷ 60 = <code>${fmtSig(A.min)} ${esc(ua)}/min</code></li>
    ${R ? `<li>Por kg: ${fmtSig(A.h)} ${esc(ua)}/h${ua !== ur ? ` × ${f(convertir(ua, ur))}` : ''} ÷ ${f(kg, 1)} kg = <code>${fmtSig(R.h)} ${esc(ur)}/kg/h</code>; ÷ 60 = <code>${fmtSig(R.min)} ${esc(ur)}/kg/min</code></li>` : ''}
  </ol></div>`;
  $('qout').innerHTML = box + tiers + tabla + how;
}

function qpaEvento(e) {
  if (e.type === 'click') {
    if (e.target.id === 'back') view('home');
    if (e.target.id === 'clear') { S.qpa = qpaInit(S.qpa.f); S.w = ''; modQpa(); }
    return;
  }
  const t = e.target.id, Q = S.qpa;
  if (t === 'qf') { S.qpa = qpaInit(e.target.value); modQpa(); return; }
  if (t === 'qu') Q.u = e.target.value;
  else if (t === 'qc') Q.cant = e.target.value;
  else if (t === 'qv') Q.vol = e.target.value;
  else if (t === 'qr') Q.mlh = e.target.value;
  else if (t === 'w') S.w = e.target.value;
  else return;
  qpaOut();
}

/* ---------- Módulo hiponatremia (textos; los números vienen de hiponatremia.js) ---------- */

/* Preferencia del hospital que se recuerda en este navegador: unidad del laboratorio */
const pref = (k, def) => { try { return localStorage.getItem(k) || def; } catch (e) { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
const naInit = () => ({ na: '', sx: '0', ac: 'c', vol: 'eu', unk: false, risk: {}, ctl: '', nb: '1', una: '', uk: '', u: pref('si-unidad-na', 'mmol/L') });
S.na = naInit();
const RISK_T = { mal: 'Malnutrición', alc: 'Alcohol o hepatopatía', neo: 'Neoplasia', hk: 'Hipopotasemia', hp: 'Hipofosfatemia' };
const SX = [['0', 'Ninguno o leves', 'Sin síntomas o solo déficit de atención'], ['1', 'Moderados', 'Náuseas, confusión nueva, cefalea, mareo, calambres'], ['2', 'Graves', 'Somnolencia, convulsiones, signos de HTIC; vómitos con otros síntomas graves']];
const seg = (k, opts) => `<div class="seg">${opts.map(([v, t, sm]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${S.na[k] === v}">${esc(t)}${sm ? `<small>${esc(sm)}</small>` : ''}</button>`).join('')}</div>`;

function modNa() {
  const N = S.na, UN = esc(N.u);
  $('calc').innerHTML = `
  <div class="bar"><button type="button" id="back">← Cambiar fármaco</button><button type="button" id="clear">Limpiar datos</button></div>
  <div class="head"><h2>HIPONATREMIA</h2></div>
  <p class="fx">Clasificación, bolo de suero salino hipertónico, objetivos, límites de corrección y plan ante sobrecorrección según el consenso de la Sociedad Austriaca de Nefrología (2024). Las fórmulas que predicen el cambio de sodio no se recomiendan: nunca sustituyen a los controles frecuentes.</p>
  <div class="step pair">
    <div><label for="nNa">Sodio actual</label><div class="unit"><input id="nNa" inputmode="decimal" autocomplete="off" value="${esc(N.na)}"><select id="uNa" aria-label="Unidad del laboratorio">${UNIDADES_ION.map(u => `<option${u === N.u ? ' selected' : ''}>${u}</option>`).join('')}</select></div><div class="msg" id="nm"></div></div>
    <div><label for="w">Peso del paciente</label><div class="unit"><input id="w" inputmode="decimal" autocomplete="off" value="${esc(S.w)}"${N.unk ? ' disabled' : ''}><b>kg</b></div>
      <label class="chk"><input type="checkbox" id="unk"${N.unk ? ' checked' : ''}> Peso desconocido</label></div>
  </div>
  <div class="step"><h3>Síntomas</h3>${seg('sx', SX)}</div>
  <div class="step"><h3>Evolución</h3>${seg('ac', [['a', 'Aguda', 'Menos de 48 h documentadas'], ['c', 'Crónica o desconocida', 'Más de 48 h o sin datos']])}</div>
  <div class="step"><h3>Volemia</h3>${seg('vol', [['hipo', 'Hipovolemia'], ['eu', 'Euvolemia', 'SIAD probable'], ['hiper', 'Hipervolemia', 'IC, cirrosis, ERC']])}
    ${N.vol === 'eu' ? `<div class="pair" style="margin-top:12px"><div><label for="una">Na en orina (opcional)</label><div class="unit"><input id="una" inputmode="decimal" autocomplete="off" value="${esc(N.una)}"><b>${UN}</b></div></div><div><label for="uk">K en orina (opcional)</label><div class="unit"><input id="uk" inputmode="decimal" autocomplete="off" value="${esc(N.uk)}"><b>${UN}</b></div></div></div>` : ''}</div>
  <div class="step"><h3>Factores de riesgo de síndrome de desmielinización osmótica</h3><div class="chks">${RIESGOS.map(k => `<label class="chk"><input type="checkbox" data-rk="${k}"${N.risk[k] ? ' checked' : ''}> ${esc(RISK_T[k])}</label>`).join('')}</div>
    <p class="msg">Na &lt; 105 ${UN} se tiene en cuenta automáticamente.</p></div>
  <div id="out"></div>
  <div class="step fu"><h3>Seguimiento tras el bolo</h3>
    <div class="pair"><div><label for="ctl">Sodio de control</label><div class="unit"><input id="ctl" inputmode="decimal" autocomplete="off" value="${esc(N.ctl)}"><b>${UN}</b></div></div>
    <div><label>Bolos administrados</label>${seg('nb', [['1', '1'], ['2', '2'], ['3', '3']])}</div></div>
    <div id="fu"></div></div>
  <p class="src">Fuente: Schwarz C, Lindner G, Windpessl M, Knechtelsdorfer M, Säemann MD. Konsensusempfehlungen zur Diagnose und Therapie der Hyponatriämie der Österreichischen Gesellschaft für Nephrologie 2024. Wien Klin Wochenschr. 2024;136(Suppl 1):1–33. <a href="https://doi.org/10.1007/s00508-024-02325-5">doi:10.1007/s00508-024-02325-5</a> (CC BY 4.0). Pendiente de revisar la corrección publicada en octubre de 2024.</p>`;
  naOut();
}

function naRead() {
  const N = S.na;
  N.na = $('nNa').value; S.w = $('w').value; N.unk = $('unk').checked;
  document.querySelectorAll('[data-rk]').forEach(c => N.risk[c.dataset.rk] = c.checked);
  N.ctl = $('ctl').value;
  if ($('una')) { N.una = $('una').value; N.uk = $('uk').value; }
  if (N.u !== $('uNa').value) { N.u = $('uNa').value; guardar('si-unidad-na', N.u); }
  $('w').disabled = N.unk;
}

function naOut() {
  const N = S.na, fu = $('fu'), UN = esc(N.u);
  const e = evaluarNa({
    na: N.na, peso: S.w, pesoDesconocido: N.unk, sintomas: +N.sx, aguda: N.ac === 'a',
    volemia: N.vol, riesgos: N.risk, naOrina: N.una, kOrina: N.uk, naControl: N.ctl, bolos: +N.nb, unidad: N.u
  });
  $('nm').textContent = '';
  if (e.estado === 'vacio') { $('out').innerHTML = `<div class="res"><div class="k">Hiponatremia</div><div class="big">— <span>${UN}</span></div><p>Introduce el sodio actual.</p></div>`; fu.innerHTML = ''; return; }
  if (e.estado === 'fueraRango') { $('nm').textContent = 'Valor fuera de rango: compruébalo.'; $('nm').className = 'msg s'; $('out').innerHTML = ''; fu.innerHTML = ''; return; }
  if (e.estado === 'normal') { $('out').innerHTML = `<div class="res ok"><div class="k">Natremia ${f(e.na, 1)} ${UN}</div><p>No hay hiponatremia (Na ≥ 135 ${UN}).</p></div>`; fu.innerHTML = ''; return; }

  const { na, sintomas: sx, aguda: acute, bolo, peso: w } = e;
  const sxT = ['sin síntomas o leves', 'síntomas moderados', 'síntomas graves'][sx];
  const cls = `Hiponatremia ${e.gravedad} (${f(na, 1)} ${UN}) · ${sxT} · ${acute ? 'aguda' : 'crónica o de evolución desconocida'}`;
  const motivo = bolo ? { graves: 'Indicado por síntomas graves (con cualquier Na).', profunda: `Indicado por Na &lt; 125 ${UN}: bolo aunque no haya síntomas.`, moderadaSintomas: `Indicado por Na 125–129 ${UN} con síntomas.` }[bolo.motivo] : '';
  let box, instr = '';
  if (bolo) {
    if (bolo.volumen === null) box = `<div class="res w"><div class="k">Indicado bolo de suero salino hipertónico al 3 %</div><p>${esc(cls)}</p><p>${motivo}</p><p>Introduce el peso o marca «Peso desconocido» para calcular el volumen.</p></div>`;
    else {
      const { volumen: vol, ritmo: rate } = bolo;
      box = `<div class="res ${sx === 2 ? 's' : 'w'}"><div class="k">Bolo de suero salino hipertónico al 3 %</div><div class="big">${vol}<span>ml en 10 min</span></div><p>${bolo.porPesoDesconocido ? 'Peso desconocido: 100 ml' : `2 ml/kg × ${f(w, 1)} kg${bolo.limitadoAlMaximo ? ' → máximo 150 ml' : ''}`} · bomba a ${rate} ml/h durante 10 min</p><p>${esc(cls)}</p><p>${motivo}</p></div>`;
      instr = `<div class="prep"><h3>Instrucción para enfermería</h3><p class="v">Pasa ${vol} ml de suero salino hipertónico al 3 % en 10 minutos (bomba a ${rate} ml/h) y saca sodio a los 10–20 minutos.</p></div>`;
    }
  } else {
    box = `<div class="res ok"><div class="k">Sin indicación de suero hipertónico</div><div class="big" style="font-size:clamp(28px,6vw,40px)">Tratamiento etiológico</div><p>${esc(cls)}</p></div>`;
    if (e.fluidoIsotonico) instr = `<div class="prep"><h3>Instrucción para enfermería</h3><p class="v">Pasa fluido isotónico a ${e.fluidoIsotonico[0]}–${e.fluidoIsotonico[1]} ml/h y saca sodio cada 4–6 horas.</p><p class="fn">(cada 2–3 horas si la diuresis supera 100 ml/h)</p></div>`;
  }

  let eti;
  if (e.volemia === 'hipo') eti = `<li>Fluido isotónico a 1–1,25 ml/kg/h${e.fluidoIsotonico ? ` = <b>${e.fluidoIsotonico[0]}–${e.fluidoIsotonico[1]} ml/h</b>` : ''}.</li><li>Sodio cada 4–6 h; cada 2–3 h si diuresis &gt; 100 ml/h (riesgo de autocorrección).</li>`;
  else if (e.volemia === 'hiper') eti = `<li>Restricción hídrica &lt; 1–1,5 L/día; diurético de asa de elección.</li><li>Cirrosis: albúmina IV más eficaz que la restricción; suspender tiazidas y antialdosterónicos.</li><li>Evitar tiazidas en enfermedad renal.</li>`;
  else {
    const fr = e.furst ? `<li>Cociente de Furst (Na + K orina) / Na plasma = <b>${f(e.furst.cociente, 2)}</b> → ${e.furst.restriccion ? `restricción a <b>${e.furst.restriccion} ml/día</b>` : '<b>la restricción sola no basta</b>: valorar urea, tolvaptán (si Na &gt; 125) o empagliflozina'}.</li>` : '';
    eti = `<li>SIAD: restricción hídrica guiada por el cociente de Furst (&lt; 0,5: 1000 ml/día; 0,5–1: 500 ml/día; &gt; 1: insuficiente).</li>${fr}<li>Alternativas: urea oral 0,25–0,5 g/kg/día (máx. 90 g/día); tolvaptán solo si Na &gt; 125 ${UN}.</li>`;
  }
  const O = e.objetivos, L = e.limites, SC = e.sobrecorreccion;
  const plan = `<div class="plan">
   <h3>Antes del tratamiento</h3><ul><li>Confirmar la hiponatremia y descartar hiperglucemia.</li></ul>
   ${bolo ? `<h3>Bolo y repeticiones</h3><ul><li>NaCl 3 %, 2 ml/kg (máx. 150 ml; 100 ml si el peso es desconocido) en 10 min; vía periférica válida.</li><li>Control de sodio y clínica a los 10–20 min de cada bolo.</li><li>Repetir si el sodio sube &lt; 4–6 ${UN} y/o no mejoran los síntomas. <b>Máximo 3 dosis.</b></li><li>Bolo más rápido solo ante amenaza vital (apnea, convulsión generalizada).</li></ul>` : ''}
   <h3>Objetivo</h3><ul>${O.bolo ? `<li>Subida aguda de 4–6 ${UN} → <b>Na ${f(O.bolo[0], 1)}–${f(O.bolo[1], 1)}</b>${sx === 2 ? ', en la primera hora' : ''}.</li>` : ''}${O.h24 ? `<li>Crónica: subir 6–8 ${UN} en 24 h → <b>Na ${f(O.h24[0], 1)}–${f(O.h24[1], 1)} a las 24 h</b>.</li>` : ''}</ul>
   <h3>Límites de corrección</h3><ul>${!L ? '<li>Aguda documentada: no precisa límite máximo en las primeras 24–48 h.</li>' : `<li>No superar <b>Na ${f(L.h24, 1)} a las 24 h</b> (+8) ni <b>Na ${f(L.h48, 1)} a las 48 h</b> (+16).</li>${L.altoRiesgo ? `<li><b>Alto riesgo de desmielinización:</b> considerar un máximo de 4–6 ${UN} en 24 h → <b>Na ${f(L.altoRiesgo[0], 1)}–${f(L.altoRiesgo[1], 1)}</b>.</li>` : ''}`}</ul>
   <h3>Tratamiento etiológico (${e.volemia === 'hipo' ? 'hipovolemia' : e.volemia === 'hiper' ? 'hipervolemia' : 'euvolemia'})</h3><ul>${eti}</ul>
   <h3>Monitorización</h3><ul><li>Sintomático con Na &lt; 130: sodio cada 6 h hasta &gt; 135 y otro a las 24 h.</li><li>Riesgo de sobrecorrección (K &lt; 3, Na inicial &lt; 110, Osm orina &lt; 150, vómitos o somnolencia, mujer, IMC bajo, polidipsia o diuresis alta, hipovolemia inicial, ingesta baja de solutos, déficit de cortisol, tiazidas): cada 2–4 h.</li><li>Usar siempre el mismo método (laboratorio o gasometría).</li></ul>
   <h3>Si hay sobrecorrección${L ? ` (Na &gt; ${f(L.sobrecorreccion, 1)} en 24 h)` : ''}</h3><ul><li>Suspender todas las medidas que suben el sodio.</li><li>Suero glucosado al 5 %: iniciar a 5 ml/kg/h${SC ? ` = <b>${SC.sg5_mlh} ml/h</b>` : ''} (máx. 500 ml/h + diuresis horaria); unos 3 ml/kg bajan 1 ${UN}, total aprox. 10 ml/kg${SC ? ` = ${SC.total_ml} ml` : ''}.</li><li>Si hay poliuria (diuresis &gt; 1 ml/kg/h o &gt; 100 ml/h${SC ? `; en este paciente, &gt; <b>${SC.umbralDiuresis_mlh} ml/h</b>` : ''}): desmopresina 2 µg IV cada 6–8 h junto con SG 5 %. No por vía intranasal.</li><li>Sodio cada 1–2 h. Tiamina ≥ 100 mg IV si malnutrición o alcohol.</li></ul>
  </div>`;
  $('out').innerHTML = box + instr + plan;

  const F = e.seguimiento;
  if (!F) { fu.innerHTML = bolo ? '' : '<p class="msg">Solo aplica si se ha administrado un bolo.</p>'; return; }
  fu.innerHTML = mensajesSeguimiento(F, e.limite24, bolo.volumen, N.u, +N.nb)
    .map(({ tipo, texto }) => `<div class="res ${tipo}" style="margin-top:12px"><p style="margin:0">${esc(texto).replace(/^Atención:/, '<b>Atención:</b>')}</p></div>`).join('');
}

/* ---------- Búsqueda: la lista se ve siempre; la casilla (y el teclado) solo al pulsar la lupa ---------- */

function buscar(abrir) {
  $('qbox').hidden = !abrir; $('busca').hidden = abrir;
  $('lupa').setAttribute('aria-expanded', abrir);
  if (abrir) $('q').focus(); // dentro del toque: así iOS sí abre el teclado
  else { $('q').value = ''; list(); }
}

/* ---------- Eventos ---------- */

function enlazar() {
  $('q').addEventListener('input', list);
  $('lupa').addEventListener('click', () => buscar(true));
  $('qx').addEventListener('click', () => { buscar(false); $('lupa').focus(); });
  $('q').addEventListener('keydown', e => {
    if (e.key === 'Escape') { buscar(false); $('lupa').focus(); }
    if (e.key === 'Enter') $('q').blur(); // cierra el teclado y deja ver la lista filtrada
  });
  $('list').addEventListener('click', e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    if (b.dataset.id !== S.drug) { S.drug = b.dataset.id; S.dl = null; S.dose = ''; S.rate = ''; S.mode = 'dosis'; S.ok = false; }
    list(); calc(); view('calc');
    const i = $('nNa') && !$('nNa').value ? $('nNa') : $('w') && !$('w').value ? $('w') : $('val');
    if (i) i.focus({ preventScroll: true });
  });
  // Inicio: dos opciones. En «Elige fármaco» se vuelve al último fármaco elegido (o al primero).
  $('qpa').addEventListener('click', () => { if (S.drug !== 'qpa') S.ultimo = S.drug; S.drug = 'qpa'; calc(); view('qpa'); });
  $('elegir').addEventListener('click', () => { if (S.drug === 'qpa') S.drug = S.ultimo || D[0].id; buscar(false); list(); calc(); view('pick'); });
  $('inicio').addEventListener('click', () => { buscar(false); view('home'); });
  $('calc').addEventListener('click', e => {
    if (S.drug === 'qpa') return qpaEvento(e);
    const mod = get().modulo;
    const m = e.target.closest('[data-k]');
    if (m && mod) { naRead(); S.na[m.dataset.k] = m.dataset.v; modNa(); return; }
    if (e.target.id === 'clear' && mod) { S.na = naInit(); S.w = ''; modNa(); $('nNa').focus(); return; }
    const b = e.target.closest('[data-dil]');
    if (b) { S.dl = { ...dilucionInicial(get(), +b.dataset.dil), drug: S.drug }; S.ok = false; calc(); return; }
    const dm = e.target.closest('[data-dm]');
    if (dm) { const x = get(); S.dl = { ...cambiarModoDilucion(dl(x), x, dm.dataset.dm), drug: x.id }; S.ok = false; calc(); if (dm.dataset.dm === 'personal') $('dc').focus(); return; }
    const id = e.target.id;
    if (id === 'conf') { S.ok = true; result(); }
    if (id === 'clear') { S.w = ''; S.dose = ''; S.rate = ''; S.mode = 'dosis'; S.dl = null; S.ok = false; calc(); ($('w') || $('val')).focus(); }
    if (id === 'back') { view('pick'); buscar(false); }
  });
  $('calc').addEventListener('change', e => {
    if (S.drug === 'qpa') { if (e.target.id === 'qf' || e.target.id === 'qu') qpaEvento(e); return; }
    if (get().modulo) { naRead(); if (e.target.id === 'uNa') { modNa(); $('uNa').focus(); } else naOut(); return; }
    if (e.target.id === 'pres') { S.dl.pres = e.target.value === '' ? null : +e.target.value; result(); }
    if (e.target.id === 'dd') { S.dl.diluyente = e.target.value; result(); }
    if (e.target.id === 'mode') {
      const L = S.last; S.mode = e.target.value; S.ok = false;
      if (L) { if (S.mode === 'ritmo') S.rate = fmtCampo(L.mlh, 2); else S.dose = fmtCampo(L.dose, 3); }
      calc(); $('val').focus();
    }
  });
  $('calc').addEventListener('input', e => {
    if (S.drug === 'qpa') { if (e.target.tagName === 'INPUT') qpaEvento(e); return; }
    if (get().modulo) { naRead(); naOut(); return; }
    if (e.target.id === 'w') S.w = e.target.value;
    else if (e.target.id === 'val') { if (S.mode === 'ritmo') S.rate = e.target.value; else S.dose = e.target.value; }
    else if ((e.target.id === 'dc' || e.target.id === 'dv') && S.dl?.modo === 'personal') { S.dl[e.target.id === 'dc' ? 'cant' : 'vol'] = e.target.value; }
    else return;
    S.ok = false; result();
  });
  // Aviso importante: «Entrar» solo se activa al marcar la casilla. Se muestra en cada apertura (ver aviso.js).
  $('acepto').addEventListener('change', () => { $('ok').disabled = !$('acepto').checked; });
  $('ok').addEventListener('click', () => { if (!$('acepto').checked) return; $('ov').hidden = true; });
  $('verAviso').addEventListener('click', mostrarAviso);
  addEventListener('pageshow', ev => { if (debeMostrarAviso({ tipo: 'pageshow', persisted: ev.persisted })) mostrarAviso(); });
}

/* ---------- Arranque: cargar y comprobar la biblioteca ---------- */

function fallo(titulo, lista) {
  $('calc').innerHTML = `<div class="err"><b>${esc(titulo)}</b>${lista?.length ? `<ul>${lista.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}<p>La calculadora no se usará hasta que se corrija.</p></div>`;
  $('pick').hidden = true; document.body.className = 'v-calc';
}

async function iniciar() {
  try { localStorage.removeItem(CLAVE_AVISO_ANTIGUA); } catch (e) { }   // resto de las versiones hasta la 0.14.3
  if (debeMostrarAviso({ tipo: 'carga' })) mostrarAviso();
  try {
    const res = await fetch('datos/biblioteca.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    LIB = await res.json();
  } catch (e) { fallo('No se ha podido cargar la biblioteca de fármacos.'); return; }
  const errores = validarBiblioteca(LIB);
  if (errores.length) { fallo('La biblioteca de fármacos tiene errores:', errores); return; }
  D = LIB.farmacos;
  const b = LIB.biblioteca, [y, mo, dd] = b.fecha.split('-');
  $('lib').textContent = `Biblioteca: ${b.nombre} v${b.version} · ${dd}/${mo}/${y}${b.verificada ? '' : ' · datos sin verificar'}`;
  enlazar(); list(); calc();
}

/* ---------- Sin conexión: service worker y aviso de versión nueva ---------- */

async function sinConexion() {
  if (!('serviceWorker' in navigator)) return;
  let reg;
  try { reg = await navigator.serviceWorker.register('sw.js'); } catch (e) { return; } // p. ej., vista previa sin dominio propio
  const listo = () => { $('offline').textContent = ` · App v${VERSION_APP} · disponible sin conexión`; };
  const nueva = () => { if (reg.waiting && navigator.serviceWorker.controller) $('upd').hidden = false; };
  if (reg.active) listo();
  navigator.serviceWorker.ready.then(listo);
  nueva();
  reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', nueva));
  let pedido = false;
  $('updb').addEventListener('click', () => { pedido = true; $('updb').disabled = true; reg.waiting?.postMessage('activar'); });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (pedido) location.reload(); });
  // Al volver a la app (p. ej., desbloquear el móvil), mirar si hay versión nueva.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); });
}

iniciar();
sinConexion();
