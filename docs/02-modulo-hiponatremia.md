# Simple Infussion — Módulo de iones: hiponatremia

Versión 0.1 · Borrador · 11/12/2026

## Criterio de fuentes
- Solo guías **publicadas** y **de 2024 en adelante** (decisión del autor, 11/12/2026). Si hay varias, la más reciente.
- Se descartan por antigüedad: la guía europea ESE/ESICM/ERBP (Spasovski et al., 2014) y el consenso SEEN-Grupo Acqua (Barajas Galindo et al., 2023).
- No se ha encontrado ninguna guía de hiponatremia de 2024 o posterior en la revista *Emergencias* ni de sociedades europeas de urgencias.

## Fuente utilizada
**Schwarz C, Lindner G, Windpessl M, Knechtelsdorfer M, Säemann MD.** Konsensusempfehlungen zur Diagnose und Therapie
der Hyponatriämie der Österreichischen Gesellschaft für Nephrologie 2024. *Wien Klin Wochenschr.* 2024;136(Suppl 1):1–33.
doi:10.1007/s00508-024-02325-5 · PMID 38421476 · Licencia CC BY 4.0.

⚠️ **Pendiente:** existe una corrección publicada en octubre de 2024 (doi:10.1007/s00508-024-02454-x) que aún no se ha revisado.

Otra guía candidata, no revisada todavía: *Swedish Guidelines for Hyponatremia 2024 (Vårdprogram för hyponatremi)*.

## Contenido implementado (según la fuente)
| Elemento | Criterio |
|---|---|
| Gravedad bioquímica | Leve 130–134 · Moderada 125–129 · Profunda < 125 mmol/L |
| Síntomas moderados | Náuseas, confusión de nueva aparición, cefalea, mareo, calambres |
| Síntomas graves | Somnolencia, convulsiones, signos de hipertensión intracraneal; vómitos solo junto a otros síntomas graves |
| Aguda / crónica | Aguda: < 48 h documentadas. En caso de duda, crónica |
| Indicación de bolo | Síntomas moderados o graves; o aguda con descenso > 10 mmol/L en < 48 h |
| Bolo | NaCl 3 %, 2 ml/kg (máx. 150 ml; 100 ml si peso desconocido) en 10 min; vía periférica válida |
| Control y repetición | Na y clínica a los 10–20 min; repetir si subida < 4–6 mmol/L y/o sin mejoría; máximo 3 dosis |
| Objetivo | Subida aguda de 4–6 mmol/L (síntomas graves: en la 1.ª hora). Crónica: 6–8 mmol/L en 24 h |
| Límites (crónica) | Máx. 8 mmol/L en 24 h y 16 en 48 h. Alto riesgo de SDO: considerar 4–6 en 24 h. Aguda: sin límite en 24–48 h |
| Riesgo de SDO | Na < 105, malnutrición, alcohol o hepatopatía, neoplasia, hipopotasemia, hipofosfatemia |
| Hipovolemia | Fluido isotónico 1–1,25 ml/kg/h; Na cada 4–6 h (cada 2–3 h si diuresis > 100 ml/h) |
| SIAD | Restricción hídrica según cociente de Furst: < 0,5 → 1000 ml/día; 0,5–1 → 500 ml/día; > 1 → insuficiente |
| Sobrecorrección | > 8 mmol/L en 24 h (> 6 en alto riesgo): suspender; SG 5 % a 5 ml/kg/h (máx. 500 ml/h + diuresis), ~3 ml/kg baja 1 mmol/L, total ~10 ml/kg; desmopresina 2 µg IV si diuresis > 1,5 ml/kg/h, cada 6–8 h; Na cada 1–2 h; tiamina ≥ 100 mg IV si procede |
| Fórmulas predictivas | **No se recomiendan** (imprecisas): no se implementa Adrogué-Madias |

## No procede de la guía (cálculo propio, verificar)
- Ritmo de bomba del bolo: volumen × 6 (ml en 10 min → ml/h).
- Preparación de SSH 3 % sobre un SF 0,9 % de 100 ml (máximo de envase habitual en los hospitales): se sacan x ml del suero y se
  añaden x ml de concentrado, con x = 100 × (3 − 0,9) / (c − 0,9), redondeado a 0,5 ml.
  - NaCl 20 %: x = 10,99 → **11 ml** (resultado 3,00 %).
  - NaCl 1 M (5,84 %): x = 42,51 → **42,5 ml** (resultado 3,00 %).
  - Comprobación con la receta anterior de 250 ml: 27,5 ml de NaCl 20 %.
  - Bolo de más de 100 ml (hasta 150 ml): dos sueros; se pasa el primero entero y el resto del segundo.
- La guía recomienda tener SSH 3 % comercial disponible; en España no hay ninguno comercializado (CIMA, 12/12/2026).

## Presentaciones para preparar el SSH 3 % (CIMA, API pública, 12/12/2026)
Están en la biblioteca (`hipertonico.opciones`) como «sin verificar». La opción elegida se recuerda en el navegador.

| Opción | Registro CIMA | Comercializado | Nota |
|---|---|---|---|
| Cloruro sódico 20 %, ampolla de 10 ml | 61987 · Cloruro de sodio B. Braun 20 % concentrado para solución para perfusión | Sí: 20 ampollas de 10 ml (Connect) | Uso hospitalario |
| Cloruro sódico 1 M (5,84 %), ampolla de 10 ml | 67553 · Cloruro de sodio Fresenius Kabi 5,84 % solución inyectable | Sí: 20 ampollas de 10 ml | **Problema de suministro activo**; aviso en pantalla |
| SSH 3 % preparado por farmacia (≤ 100 ml) | — | — | Depende del hospital |

Descartado: Apiroserum Cloruro Sódico 2 % (45432), solo comercializado en frascos de 500 ml, y no es al 3 %.
La API no indica mEq/ml en ningún producto. La primera búsqueda (11/12) no los encontró porque están registrados como «cloruro **de** sodio».

## Requisitos
| ID | Requisito |
|---|---|
| RF-ION-01 | Entrada "Hiponatremia" en la lista (grupo Iones) que abre un módulo propio. |
| RF-ION-02 | Entradas: Na actual, peso (o peso desconocido), síntomas, evolución, descenso > 10 mmol/L en < 48 h, volemia, factores de riesgo de SDO, Na y K en orina (opcional). |
| RF-ION-03 | Salidas: clasificación, indicación y volumen del bolo con ritmo de bomba, instrucción para enfermería, objetivos y límites en valores absolutos de Na, tratamiento etiológico, monitorización y plan de sobrecorrección con ml/h calculados. |
| RF-ION-04 | Seguimiento: con el Na de control y los bolos administrados, indica si repetir, si se alcanzó el objetivo o si hay sobrecorrección. |
| RF-ION-05 | La fuente se cita en pantalla con su DOI. |
| RF-ION-06 | Selector de unidad del laboratorio (mmol/L o mEq/L) en el Na actual; los demás campos de Na y K y los textos usan la misma unidad. Se recuerda en el navegador. Para Na y K el factor es 1; el motor admite iones divalentes (factor 2). |
| RF-ION-07 | Desplegable de preparación del SSH 3 % (visible solo si hay bolo). La nota de la instrucción para enfermería cambia con la opción y con el número de sueros necesarios. |

## Pendiente
- Que farmacia valide la receta del SSH 3 % y las presentaciones (y si conviene SF de 100 ml o de 50 ml).
- Revisar la corrección de octubre de 2024 y la guía sueca de 2024.
- Siguientes iones: potasio, calcio, magnesio y fósforo, con el mismo criterio de fuentes.
