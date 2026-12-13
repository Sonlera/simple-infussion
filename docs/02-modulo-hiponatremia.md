# PerfuCalc — Módulo de iones: hiponatremia

Versión 0.2 · Borrador · 13/12/2026 (app 0.14.3)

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
| Indicación de bolo | **Criterio del autor (13/12/2026); la guía austriaca 2024 basa la indicación en los síntomas.** Síntomas graves → siempre; Na < 125 → siempre, aunque no haya síntomas; Na 125–129 → con síntomas moderados o graves; Na 130–134 → solo con síntomas graves. Retirado el criterio «aguda con descenso > 10 mmol/L en < 48 h». La pantalla muestra el motivo de la indicación |
| Bolo | NaCl 3 %, 2 ml/kg (máx. 150 ml; 100 ml si peso desconocido) en 10 min; vía periférica válida |
| Control y repetición | Na y clínica a los 10–20 min; repetir si subida < 4–6 mmol/L y/o sin mejoría; máximo 3 dosis |
| Objetivo | Subida aguda de 4–6 mmol/L (síntomas graves: en la 1.ª hora). Crónica: 6–8 mmol/L en 24 h |
| Límites (crónica) | Máx. 8 mmol/L en 24 h y 16 en 48 h. Alto riesgo de SDO: considerar 4–6 en 24 h. Aguda: sin límite en 24–48 h |
| Riesgo de SDO | Na < 105, malnutrición, alcohol o hepatopatía, neoplasia, hipopotasemia, hipofosfatemia. Los síntomas graves **no** cuentan como alto riesgo (decisión del autor, 13/12/2026) |
| Hipovolemia | Fluido isotónico 1–1,25 ml/kg/h; Na cada 4–6 h (cada 2–3 h si diuresis > 100 ml/h) |
| SIAD | Restricción hídrica según cociente de Furst: < 0,5 → 1000 ml/día; 0,5–1 → 500 ml/día; > 1 → insuficiente |
| Sobrecorrección | > 8 mmol/L en 24 h (> 6 en alto riesgo): suspender; SG 5 % a 5 ml/kg/h (máx. 500 ml/h + diuresis), ~3 ml/kg baja 1 mmol/L, total ~10 ml/kg; si hay poliuria (diuresis > 1 ml/kg/h o > 100 ml/h, lo que se alcance antes; umbral no validado externamente), desmopresina 2 µg IV cada 6–8 h junto con SG 5 %, no por vía intranasal (decisión del autor, 13/12/2026, según su protocolo `fuentes/hiponatremia-protocolo.json`; antes 1,5 ml/kg/h); Na cada 1–2 h; tiamina ≥ 100 mg IV si procede |
| Seguimiento: textos | La variación se muestra sin signo: «Subida de 2 mmol/L», «Bajada de 3 mmol/L» o «Sin cambios (0 mmol/L)» (decisión del autor, 13/12/2026) |
| Seguimiento: sodio que baja | Alerta: comprobar que las extracciones son correctas (no extraer del brazo por el que pasa el suero; mismo método, gasometría o laboratorio) antes de decidir. La alerta va **primero**; después, si quedan dosis, «Si las extracciones han sido verificadas, repetir bolo (dosis N de 3): X ml en 10 min»; si no quedan, el aviso de máximo de dosis (decisión del autor, 13/12/2026) |
| Seguimiento: subida mayor de la esperada | Alerta si la subida desde el Na inicial supera **6 mmol/L por cada bolo administrado** (constante `SUBIDA_MAX_POR_BOLO`): comprobar la primera y la segunda extracción. Puede aparecer junto con la de sobrecorrección. **Criterio del autor (13/12/2026), coincide con el techo del objetivo de 4–6 mmol/L.** Referencia orientativa: Beck J, Arshad MF, Iqbal A, Christ-Crain M. Severe symptomatic hyponatraemia in Europe: insights into current clinical practice. *Eur J Endocrinol.* 2025;192(6):754–62. doi:10.1093/ejendo/lvaf115 (encuesta, no guía), citada por esperar ~2,5 mmol/L por bolo; ⚠️ esa cifra aún no se ha comprobado en el texto completo |
| Fórmulas predictivas | **No se recomiendan** (imprecisas): no se implementa Adrogué-Madias |

## No procede de la guía (cálculo propio, verificar)
- Ritmo de bomba del bolo: volumen × 6 (ml en 10 min → ml/h).
- Retirada en la 0.14.3 (13/12/2026, decisión del autor: no se usa habitualmente): la preparación del SSH 3 % con ampollas de NaCl 20 % o 1 M sobre un SF de 100 ml, el SSH de farmacia, el desplegable y la sección `hipertonico` de la biblioteca. La app da el volumen del bolo en ml, el ritmo en ml/h y el número de dosis.

## Requisitos
| ID | Requisito |
|---|---|
| RF-ION-01 | Entrada "Hiponatremia" en la lista (grupo Iones) que abre un módulo propio. |
| RF-ION-02 | Entradas: Na actual, peso (o peso desconocido), síntomas, evolución, volemia, factores de riesgo de SDO, Na y K en orina (opcional). |
| RF-ION-03 | Salidas: clasificación, indicación y volumen del bolo con ritmo de bomba, instrucción para enfermería, objetivos y límites en valores absolutos de Na, tratamiento etiológico, monitorización y plan de sobrecorrección con ml/h calculados. |
| RF-ION-04 | Seguimiento: con el Na de control y los bolos administrados, indica si repetir, si se alcanzó el objetivo o si hay sobrecorrección. |
| RF-ION-05 | La fuente se cita en pantalla con su DOI. |
| RF-ION-06 | Selector de unidad del laboratorio (mmol/L o mEq/L) en el Na actual; los demás campos de Na y K y los textos usan la misma unidad. Se recuerda en el navegador. Para Na y K el factor es 1; el motor admite iones divalentes (factor 2). |
| RF-ION-07 | ~~Desplegable de preparación del SSH 3 %~~ Retirado en la 0.14.3 (13/12/2026). |

## Pendiente
- Revisar la corrección de octubre de 2024 y la guía sueca de 2024.
- Siguientes iones: potasio, calcio, magnesio y fósforo, con el mismo criterio de fuentes.
