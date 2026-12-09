---
title: Paquete de preguntas pendientes para asesor legal CO
status: draft (citas Mxx Q-n verificadas mecánicamente: 236/236)
locale: es-CO
owner: CEO
---

# Paquete de preguntas pendientes — asesor legal CO

Consolidación de todos los `[PENDENTE-ASESOR]` de `docs/`, más G-CU-LEGAL y LF-44. **No es parecer jurídico.** Ninguna pregunta se responde aquí; cada una queda abierta para el asesor.

Base: [acta de engagement](acta-engagement-asesor-legal-co.md) (aceptada 2026-12-08, alcance E2) y [brief](debates/brief-revision-asesor-legal-co.md). Índice de envío: [paquete-revision-legal-externa.md](paquete-revision-legal-externa.md).

## Cómo leer

- **Fuente:** 498 ocurrencias de `PENDENTE-ASESOR` en 71 archivos de `docs/` (incluye reglas que las citan, no solo preguntas), más G-CU-LEGAL (`docs/programa/critico-consolidado.md:77`) y LF-44 (`docs/programa/registro-conflitos/LotFontes.md:51`). Se consolidan en **144 preguntas únicas** (PA-01 a PA-144). Las preguntas de naturaleza no jurídica (CTO, CFO, CEO) quedan fuera; ver Anexo A.
- **Origen:** `Mxx Q-n (:línea)` = `docs/specs/modulos/Mxx-*.md`, línea de la tabla o lista de preguntas. Otras fuentes se indican por archivo.
- **Gate:** se indica solo en el encabezado de cada ítem (tomado de la tabla de `paquete-revision-legal-externa.md`) y en las preguntas donde el gate está citado en el texto fuente.
- **Alcance E2:** *Dentro* = ítems 1–8 de `paquete-revision-legal-externa.md` (ítems 1–7 y matriz PQRS). *Fuera* = exige change order del CEO (acta, E2; ver §11).
- **Regla interina:** toda pregunta sigue D-O3(6) (`docs/programa/decisoes-do-dono-2026-12-09.md:37`): regla más restrictiva para el comportamiento del producto hasta respuesta del asesor; sin valor fijado. Excepciones en la columna Nota.

---

## 1. Dentro de E2 (ítems 1–8)

### Ítem 1 — Traspaso de administradora (G-MIGRATION-ADMIN)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-01 | ¿Qué quórum y forma de aprobación exige Ley 675 para el traspaso de administradora, por consejo o por asamblea? | M31 Q-1 (:179) |
| PA-02 | ¿Qué plazos de comunicación, revocación de acceso de la administradora saliente y SLA de la entrante son exigibles? | M31 Q-2 (:180) |
| PA-03 | ¿Es válida el acta tipo tripartita (L1–L4) del traspaso? | M31 Q-3 (:181); `acta-tipo-traspaso-administradora.md` |
| PA-04 | ¿Qué retención y transferencia de datos personales aplican en el traspaso (Ley 1581)? | M31 Q-5 (:183) |
| PA-05 | ¿Qué nivel de firma y validez (Ley 527) exige el acta de traspaso (sección 9 del acta tipo)? | M36 Q-1 (:231) |

### Ítem 2 — Asistencia laboral, UI (G-RH-TIME-ENGINE)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-06 | ¿Qué jornada, horas extra, recargos y festivos aplican por rol en Colombia (CST, Ley 2101)? | M52 Q-3 (:669); M39 Q-2 (:225) |

### Ítem 3 — Biometría de colaboradores (G-DPA-BIO-STAFF)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-07 | ¿Qué finalidad, autorización y plazo de retención aplican a datos de colaboradores (Ley 1581), incluida la política de reloj checador? | M52 Q-1 (:667); `anexo-biometria-colaborador-habeas.md` |
| PA-08 | ¿Qué plazo de retención aplica a la plantilla biométrica y al `TimeEntry`? | M39 Q-1 (:224) |

### Ítem 4 — Portal de transparencia M32 (G-ACCOUNTABILITY)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-09 | ¿La rendición anual de cuentas exige aprobación en asamblea? ¿Con qué quórum y forma de registro? | M32 Q-1 (:340) |
| PA-10 | ¿Qué valores de `UM_MENOR` y `UM_LICITACION` aplican por tipo de copropiedad? | M32 Q-2 (:341) |
| PA-11 | ¿El dictamen del portal es «válido para piloto» o vinculante? ¿Qué copy y disclaimer se publican? | M32 Q-5 (:344); `matriz-portal-transparencia-m32.md` (líneas 60–62) |

### Ítem 5 — Textos de cumplimiento M34 (G-COMPLIANCE-AUDIT)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-12 | ¿Qué ítems de LEY675-GOV, LEY675-FIN y HABEAS-1581 son críticos (exigen evidencia y aprobación)? | M34 Q-1 (:234) |
| PA-13 | ¿Qué copy se aprueba para el estado «cumplido» sin certificación ISO? | M34 Q-5 (:238); `disclaimers-compliance-m34-ui.md` |
| PA-14 | ¿Qué base legal y finalidad sustentan guardar `actor_id` e IP en `audit_log`? | M34 Q-3 (:236) |

### Ítem 6 — Contrato administradora L1→L2, cobranza (G-LEGAL-COBRANZA)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-15 | ¿Qué honorarios de cobranza son admisibles, cuál es su base normativa y si existe tope? | M22 Q-3 (:271); M8 Q-6 (:204) |
| PA-16 | ¿Qué tratamiento tributario y de retención aplica a honorarios de cobranza y servicios jurídicos? | M22 Q-11 (:279) |
| PA-17 | ¿Qué cláusulas específicas exige el contrato L1→L2, incluida la limitación de responsabilidad (§5 de la plantilla)? | M22 Q-8 (:276); `plantilla-contrato-servicios-juridico-cobranza-l1-l2.md` (:47) |
| PA-18 | ¿Puede un abogado externo invitado ver expedientes y LEG, y qué cláusula de encargado de tratamiento se exige? | M22 Q-7 (:275); M16 Q-8 (:331) |
| PA-19 | ¿Qué órgano debe autorizar el paso a cobro judicial, y qué acta es suficiente? | M22 Q-5 (:273); M8 Q-6 (:204) |

### Ítem 7 — Claims de competencia y marketing (G-LEGAL-MKT)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-20 | ¿Qué norma de publicidad engañosa (SIC) aplica a un anuncio de beneficio al conjunto y a comparativos con competidores? | M29 Q-6 (:351); `competencia-ph-colombia.md` (checklist de claims) |
| PA-21 | ¿Qué puede afirmar un badge o licencia de administradora frente a Ley 675 (validez documental)? | M28 Q-2 (:295) |
| PA-22 | ¿Hace falta permiso para usar logos y nombres de competidores en comparativos? | `competencia-ph-colombia.md` checklist (:230) |

### Ítem 8 — Matriz PQRS (G-LEGAL-PQRS)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-23 | ¿Cuál es el plazo de respuesta en días hábiles por tipo PQRS (PET, QUE, REC, SUG, DEN, ACC, PAG, ASM, DAT) y en qué norma se funda? | M5 Q-1 (:243); `matriz-pqrs-tipos-plazos.md` |
| PA-24 | ¿Qué texto de `legal_basis_hint` por tipo puede mostrarse al residente, sin garantía de validez? | M5 Q-2 (:244) |
| PA-25 | ¿Cuáles son los feriados y el horario hábil para contar días (PQRS, denuncias, descargos)? | M5 Q-5 (:247) |
| PA-26 | ¿El plazo de denuncia de 5 días hábiles de la vitrina es solo SLA interno o existe plazo legal? | M27 Q-4 (:317) |
| PA-27 | ¿Cuál es el plazo de retención de PQRS, historial y exportaciones? | M5 Q-3 (:245) |
| PA-28 | ¿La denuncia PQRS-DEN debe generar copia de radicado en M5 o quedar solo en M25? | M25 Q-8 (:240) |
| PA-29 | ¿Qué plazos y textos de respuesta aplican a PQRS de mantenimiento? | M11 Q-3 (:304) |

---

## 2. Fuera de E2 — A. Retención y custodia

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-30 | ¿Cuál es el plazo mínimo legal por categoría documental (GOV, FIN, LEG, SST, log de acceso; XML/PDF/CUFE; expedientes; actas; votos; contratos; evidencias de firma)? | M16 Q-2 (:325); M34 Q-2 (:235); M13 Q-3 (:445); M10 Q-9 (:301); M22 Q-9 (:277); M45 Q-2 (:202); M44 Q-3 (:186); M43 Q-2 (:198); M24 Q-1 (:286); M26 Q-1 (:230); M28 Q-1 (:294); M30 Q-3 (:223); M32 Q-4 (:343); M49 Q-6 (:258); M36 Q-3 (:233); M48 Q-3 (:231) |
| PA-31 | ¿Qué retención y base legal aplican a los logs de acceso y sesión? | M2 Q-3 (:222) |
| PA-32 | ¿Qué plazo de retención aplica a datos personales de copropietarios y residentes (modelo `person`)? | M1 Q-3 (:210) |
| PA-33 | ¿Qué retención y finalidad aplican a fotos y notas de OT con datos de residente o colaborador, y a la bitácora (`task_activity`) con derecho de supresión? | M11 Q-1 (:302); `analise-taskboard-dashi.md` Q-1, Q-2 (:275–276) |
| PA-34 | ¿Qué retención aplica al documento, foto y metadatos de visitante y paquetería, a clips y CCTV, a incidentes y a eventos de acceso? | M3 Q-4 (:295); M4 Q-2 (:240); M21 Q-2 (:365); M12 Q-1 (:335) |
| PA-35 | ¿Qué base legal y retención aplican a datos de terceros: contacto y `tax_id` de proveedores persona natural, asegurados, administradoras, adjudicatarios, parceiros, NIT de persona natural en ERP y OCR, contrapartes de locación, responsable interno de activos? | M11 Q-2 (:303); M23 Q-6 (:302); M24 Q-3 (:288); M26 Q-3 (:232); M28 Q-3 (:296); M30 Q-2 (:222); M32 Q-10 (:349); M47 Q-2 (:234); M48 Q-2 (:230); M51 Q-9 (:406); M43 Q-2 (:198) |
| PA-36 | ¿Qué retención aplica a registros de pagos, reversos, reembolsos, extractos (`description`, `account_mask`) y registros de cobranza? | M9 Q-4 (:316); M8 Q-3 (:201); M35 Q-3 (:227) |
| PA-37 | ¿Quién responde por chargeback y reembolso, y en qué términos? | M9 Q-5 (:317) |
| PA-38 | ¿Qué cuestionario PCI aplica (SAQ A o A-EP) y qué tratamiento de Habeas Data aplica a los datos del pagador? | M9 Q-10 (:322) |
| PA-39 | ¿Qué retención aplica a logs de comunicación, entregas, conversaciones de IA, `ai_run`, `ai_suggestion`, `delivery_attempt` y `AiRun`/`ToolCall`? | M6 Q-3 (:235); M19 Q-2 (:383); M42 Q-2 (:280) |
| PA-40 | ¿Qué base legal y retención aplican a registros de uso de dashboards y widgets (24 meses)? | M37 Q-1 (:215), Q-3 (:217); M14 Q-2 (:318) |
| PA-41 | ¿Qué retención aplica a consentimientos, denuncias, referencias y leads (Habeas Data)? | M27 Q-3 (:316); M33 Q-3 (:267) |
| PA-42 | ¿Qué retención aplica a heartbeats de dispositivos de medios indoor? | M20 Q-5 (:285) |
| PA-43 | ¿Qué retención aplica a metadatos de llamadas de citofonía y qué base la sustenta? | M15 Q-4 (:286) |
| PA-44 | ¿Qué base legal y retención aplican al motivo de reserva, y cómo se notifica al titular cuando un tercero hace la reserva? | M7 Q-5 (:239); M7 Q-6 (:240) |
| PA-45 | ¿Qué retención y acceso aplican a descargos de convivencia? | M25 Q-6 (:238) |
| PA-46 | ¿Qué retención y base Ley 1581 aplican a votos y resultados de encuestas? | M17 Q-5 (:197) |
| PA-47 | ¿Qué retención aplica a cache y datos en dispositivo, y qué limpieza al revocar? ¿Qué notificación del sistema operativo es admisible sin contenido? | M40 Q-1 (:210), Q-2 (:211) |
| PA-48 | ¿Qué retención aplica a fotos de mascota y referencia de vacuna en mudanzas y censos? | M18 Q-4 (:231) |
| PA-49 | ¿Qué base legal Ley 1581 sustenta indexar Gmail, qué retención aplica a `google_connections` y qué DPA aplica a Google/Drive? | M38 Q-1 (:207), Q-2 (:208); M16 Q-4 (:327) |
| PA-50 | ¿Qué valores de cupo diario, antelación y paz y salvo de mudanza son admisibles, y cuál es la base legal del paz y salvo? | M18 Q-1 (:228), Q-2 (:229), Q-3 (:230); M18 RN-1, RN-3, RN-5 (:55–59) |

---

## 3. Fuera de E2 — B. Datos personales, terceros y canales

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-51 | ¿Qué base legal y derechos de imagen aplican a datos de residentes en widgets y pantallas de avisos? | M20 Q-8 (:288); M20 Q-4 (:284) |
| PA-52 | ¿Qué base legal y retención aplican a datos de navegación in-app y a `campaign_resident_frequency`? | M29 Q-3 (:348); M29 Q-4 (:349) |
| PA-53 | ¿Qué criterio de edad aplica al perfil de vitrina y qué tratamiento tienen los menores y las placas de vehículo en portería? | M27 Q-2 (:315); M3 Q-7 (:298) |
| PA-54 | ¿Qué texto de autorización de habeas data se muestra en portería, al fotografiar paquetes y en CCTV? | M3 Q-7 (:298); M4 Q-3 (:241); M21 Q-4 (:367) |
| PA-55 | ¿Puede habilitarse biometría de visitante o queda solo registro manual? ¿Qué avisos de portería son obligatorios? | M3 Q-5 (:296); M12 Q-2 (:336) |
| PA-56 | ¿Aplican Ley 675 (reglamento) y Ley 1581 a CCTV? ¿Se exige DPIA? | M21 Q-1 (:364), Q-6 (:369) |
| PA-57 | ¿Qué base, finalidad, retención y responsable aplican a la localización de un residente en pánico? ¿Qué número de emergencia corresponde por país? | M52 Q-9 (:675), Q-12 (:678); M21 Q-5 (:368) |
| PA-58 | ¿Qué responsabilidad laboral, de supervisión y civil recae sobre el supervisor humano, el conjunto y GestiaPH por actos de un agente con cargo, y qué responsabilidad aplica por demora o falso accionamiento del pánico? | M52 Q-8 (:674), Q-10 (:676); M42 Q-1 (:279); `analise-taskboard-dashi.md` Q-5 (:279) |
| PA-59 | ¿Qué habilitaciones y credenciales exige la vigilancia en Colombia, qué órgano las verifica, y cómo se trata la vigilancia tercerizada (outsourcing) frente a `vendor`? | M52 Q-2 (:668), Q-7 (:673) |
| PA-60 | ¿Qué exigencias de SST por rol y qué base y límites laborales tienen la evaluación de desempeño y el 360? | M52 Q-4 (:670), Q-5 (:671) |
| PA-61 | ¿Qué contrato exige el personal administrativo compartido de la administradora? | M52 Q-6 (:672) |
| PA-62 | ¿Qué rol (controlador o encargado) tienen la copropiedad, la administradora y GestiaPH en conversaciones, ROPA y conocimiento compartido? | M19 Q-9 (:390); M53 Q-KB-3 (:496); `mapa-superficies-fraude.md` (:344) |
| PA-63 | ¿Un agregado con k y n mínimos es dato personal? ¿Qué base legal permite usar datos de un tenant en el benchmark de otro? | M53 Q-KB-1 (:494), Q-KB-2 (:495); `mapa-superficies-fraude.md` (:342–343) |
| PA-64 | ¿Qué base legal (Ley 1581) sustenta enviar nombre, mensaje e identificador de residente a un proveedor de IA fuera de Colombia? ¿Qué DPA y qué región son exigibles? | M19 Q-1 (:382), Q-5 (:386) |
| PA-65 | ¿Pueden enviarse avisos de WhatsApp a residentes sin opt-in registrado? ¿Quién recoge el consentimiento y en qué condiciones? | M6 Q-4 (:236) |
| PA-66 | ¿Usar Baileys (cliente no oficial) viola los términos de Meta? ¿Qué riesgo de bloqueo asume GestiaPH o el cliente? ¿Puede el MSA incluir «WhatsApp incluido»? | M6 Q-5 (:237); M19 Q-4 (:385) |
| PA-67 | ¿Qué región de almacenamiento y qué transferencia internacional aplican a datos de residentes, visitantes, documentos y dispositivos en cada país de expansión? | M1 Q-9 (:216); M3 Q-14 (:305); M6 Q-9 (:241); M16 Q-6 (:329); M28 Q-7 (:300); M38 Q-5 (:211); `multi-pais-nucleo-y-adaptadores.md` (:44, :128, D-J5) |
| PA-68 | ¿Puede ocultarse el número del residente en citofonía por obligación legal o por política de producto? | M15 Q-6 (:288) |
| PA-69 | ¿Un residente puede ver PQRS de otros residentes? ¿Quién puede exportar el directorio y con qué auditoría? ¿Qué formato y plazo de portabilidad de PQRS aplican al terminar contrato? | M5 Q-4 (:246); M5 Q-6 (:248); M1 Q-8 (:215) |
| PA-70 | ¿Qué texto, base legal y finalidades tiene el consentimiento Habeas Data para publicar perfil profesional? | M27 Q-1 (:314) |
| PA-71 | ¿El listado de administradoras es público anónimo o solo para usuarios autenticados? ¿Qué copy es-CO de perfil, términos y badge es admisible? | M28 Q-4 (:297); M27 Q-8 (:321) |
| PA-72 | ¿Qué categorías de publicidad y de parceiros están prohibidas o restringidas para residentes? | M29 Q-2 (:347); M30 Q-4 (:224) |

---

## 4. Fuera de E2 — C. Ley 2300 y comunicaciones

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-73 | ¿Aplican los arts. 3 y 4 de la Ley 2300 a avisos operativos, notificaciones automáticas de OT o PQRS, comparendo, convocatoria, cuotas y expensas, y a la cobranza? | M6 Q-1 (:233); M15 Q-5 (:287); M19 Q-3 (:384); M21 Q-3 (:366); M22 Q-4 (:272); M25 Q-5 (:237); M10 Q-2 (:294); `analise-taskboard-dashi.md` Q-3 (:277) |
| PA-74 | ¿Qué franjas horarias y frecuencia de contacto aplican a cobranza, recordatorios de obligaciones, encuestas, visitante, widgets, avisos de pánico y recordatorios de reserva? | M8 Q-5 (:203); M44 Q-2 (:185); M17 Q-4 (:196); M3 Q-6 (:297); M14 Q-3 (:319); M52 Q-11 (:677); M7 Q-9 (:243) |
| PA-75 | ¿Qué registro, aprobador y responsable exige la excepción `crisis` / `emergency_override`, quién responde por envío fuera de franja y quién puede romper el opt-out? | M6 Q-2 (:234), Q-7 (:239); M21 Q-3 (:366) |
| PA-76 | ¿Qué franjas y frecuencia (por hora y por pantalla) permiten avisos comerciales en áreas comunes? | M20 Q-1 (:281), Q-2 (:282) |
| PA-77 | ¿La notificación de visitante es categoría operativa o comercial? | M15 Q-9 (:291) |
| PA-78 | ¿Puede bloquearse un visitante por mora de la unidad? | M3 Q-9 (:300); M3 RN-7 (:84) |

---

## 5. Fuera de E2 — D. Asamblea, consejo y órganos (Ley 675)

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-79 | ¿Qué quórum y mayorías simple y calificada aplican por tipo de decisión? | M10 Q-1 (:293), Q-6 (:298) |
| PA-80 | ¿Qué plazo mínimo de convocatoria aplica a ordinaria y extraordinaria? | M10 Q-2 (:294) |
| PA-81 | ¿Cómo se trata un coeficiente compartido por copropietarios y qué forma debe tener el poder de apoderado? | M10 Q-4 (:296), Q-5 (:297); M1 Q-2 (:209) |
| PA-82 | ¿Qué método de identificación del votante es válido en asamblea virtual, qué consentimiento se exige y si la grabación requiere consentimiento de cada participante? *(Incluye la grabación de citofonía: M15 Q-3, :285.)* | M10 Q-3 (:295), Q-7 (:299); M15 Q-3 (:285) |
| PA-83 | ¿Si el quórum es insuficiente, puede retomarse la asamblea en la misma fecha, y con qué plazo? | M10 Q-8 (:300) |
| PA-84 | ¿Qué quórum de consejo (`BOARD_QUORUM`) aplica por tipo de acto? ¿Quién firma y con qué quórum la renuncia (waiver) de conciliación? | M36 Q-2 (:232); M32 Q-11 (:350) |
| PA-85 | ¿Qué disclaimers de validez son obligatorios en el acta y qué firmantes exige Ley 675? | M10 Q-7 (:299); M46 Q-2 (:256) |
| PA-86 | ¿Qué regla de revisión de acta antes de la firma exigen Ley 675 y el reglamento? ¿Puede el consejero ver el borrador antes de la revisión de presidencia? | M46 Q-1 (:255), Q-4 (:258) |
| PA-87 | ¿Puede un agente redactar borrador de texto jurídico de asamblea? | M46 Q-3 (:257) |
| PA-88 | ¿En una encuesta, vota el residente o solo el copropietario? ¿Cuál es el texto exacto del disclaimer «no vinculante»? ¿Qué anonimato aplica a la encuesta y a su publicación agregada? *(Gate G-LEGAL-ASM.)* | M17 Q-2 (:194), Q-3 (:195), Q-6 (:198) |
| PA-89 | ¿Cuál es el dictamen de G-LEGAL-ASM para publicar actas y para la modalidad de asamblea? | M16 Q-3 (:326) |
| PA-90 | ¿Quién tiene autoridad para firmar contratos en nombre del conjunto: consejo o administración? | M16 Q-7 (:330) |
| PA-91 | ¿Qué órgano aprueba cada acto por monto y tipo (contratos, proveedores, parceiros, convocatorias, obra estructural, baja de bien común, locación de bien común, manual de convivencia) y con qué acta? | M24 Q-2 (:287); M30 Q-1 (:221); M20 Q-3 (:283); M23 Q-5 (:301); M32 Q-3 (:342); M49 Q-3 (:255); M51 Q-6 (:403); M25 Q-7 (:239) |
| PA-92 | ¿Qué sanción económica de convivencia puede aplicarse y quién la aprueba, con qué quórum? ¿Pueden aplicarse multas a cartera y qué garantías de contradicción exigen reglamento y ley? | M25 Q-1 (:233), Q-2 (:234), Q-3 (:235) |
| PA-93 | ¿Qué plazos de descargos y de decisión aplican, y cuál es la regla de cálculo en días hábiles? | M25 Q-4 (:236) |
| PA-94 | ¿Qué expedientes tienen plazo legal o procesal que deba generar alerta, y con qué base? ¿Qué soporte documental exige la ley para escalar un comparendo a expediente? ¿Puede el ZIP llamarse «paquete probatorio» y qué disclaimer acompaña cada documento? | M22 Q-1 (:269), Q-2 (:270), Q-6 (:274), Q-10 (:278) |
| PA-95 | ¿Puede la administradora (L1) ver saldo y aging por unidad, o solo agregado por copropiedad? ¿Qué base de Ley 675 y Ley 1581 aplica? | M14 Q-1 (:317) |

---

## 6. Fuera de E2 — E. Fondos, bienes comunes, cobranza y sanciones

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-96 | ¿Las receitas de bienes y zonas comunes (locación, publicidad) entran al fondo ordinario y pueden reducir la cuota de administración? | M32 Q-6 (:345); M49 Q-2 (:254); M51 Q-1 (:398) |
| PA-97 | ¿Qué destino legal tienen los fondos extraordinarios e imprevistos, y los rendimientos y excedentes de fondos de reserva entran en el fondo ordinario o extraordinario? | M45 Q-1 (:201); M32 Q-8 (:347); M51 Q-3 (:400); `analise-receitas-condominio.md` R8 (:22) |
| PA-98 | ¿Cuál es el destino de multas, y de depósitos y multas de reserva (fondo o caja general)? | `analise-receitas-condominio.md` R6 (:20); M7 Q-1 (:235) |
| PA-99 | ¿Quién recibe la receita de publicidad (conjunto, administradora o GestiaPH), bajo Ley 675? | M29 Q-7 (:352) |
| PA-100 | ¿Cuáles son los límites de intereses de mora y de multas por reglamento, y cuál es la forma de cálculo? | M32 Q-7 (:346); M51 Q-2 (:399); `analise-receitas-condominio.md` R7 (:21) |
| PA-101 | ¿Cuáles son las faixas de mora válidas (1–30, 31–60, 61–90, prejurídico, judicial)? *(Conflicto anotado en `analise-receitas-condominio.md` R7: M8 «31 días = mora» frente a las faixas de mora.)* | M8 Q-2 (:200); `analise-receitas-condominio.md` R7 (:21) |
| PA-102 | ¿Cuál es la orden de imputación de pagos (mora, vigente, extraordinaria o antigüedad) y un saldo a favor se aplica a cargos futuros o se devuelve? | M8 Q-1 (:199), Q-4 (:202) |
| PA-103 | ¿Qué artículos de Ley 675 rigen las cuotas de administración y extraordinarias (base, aprobación, regla de cálculo) para la cobranza? | M8 Q-7 (:205) |
| PA-104 | ¿Scoring externo y reporte a centrales de riesgo entran en el sistema? | M8 Q-8 (:206) |
| PA-105 | ¿Qué forma, plazo y condiciones tiene un contrato de uso de bien común? | M51 Q-4 (:401); M32 Q-9 (:348) |
| PA-106 | ¿Qué espacios son de propiedad común y cuáles de unidad privada, según el reglamento? | M51 Q-5 (:402) |
| PA-107 | ¿Qué modelo económico (canon fijo por m², porcentaje sobre ventas brutas o mixto) y qué porcentaje aplican? ¿Qué base auditada y periodicidad verifican el porcentaje sobre facturación? | M49 Q-1 (:253); M50 Q-1 (:230); M51 Q-8 (:405) |
| PA-108 | ¿Qué condiciones de autorización aplican a terceros no residentes? | M51 Q-11 (:408) |
| PA-109 | ¿Qué régimen sectorial y qué licencias aplican a telecom y energía (radiación, autogeneración, revenda)? ¿Puede el reglamento permitir contrato con operador? | M50 Q-2 (:231), Q-4 (:233), Q-6 (:235) |
| PA-110 | ¿Qué regla de rateio aplica al consumo compartido de electroposto entre unidades? | M50 Q-5 (:234) |
| PA-111 | ¿Qué tipo de obligación en M44 genera el vencimiento de un contrato de bien común? | M50 Q-7 (:236) |
| PA-112 | ¿Cuál es la base legal de la penalidad por no-show y de la política de cancelación de reservas (plazo y penalidad)? | M7 Q-4 (:238), Q-7 (:241) |
| PA-113 | ¿Cuál es el plazo de retiro de un paquete tras la notificación, y qué notificación requiere el residente? | M4 Q-1 (:239) |

---

## 7. Fuera de E2 — F. Seguros, contratos, proveedores y laboral

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-114 | ¿Qué pólizas son exigibles a la PH y con qué mínimos (Ley 675 y reglamento)? ¿Qué responsabilidad civil debe mantener la operadora de concesión? | M26 Q-2 (:231); M49 Q-5 (:257) |
| PA-115 | ¿Qué régimen de corretaje y comisiones de seguros aplica en Colombia? | M26 Q-5 (:234) |
| PA-116 | ¿Una póliza de proveedor vencida solo genera alerta o también bloquea nueva OC? | M24 Q-4 (:289); M26 Q-4 (:233) |
| PA-117 | ¿Qué certificación o inspección exige cada categoría de equipo, y con qué plazo? | M23 Q-4 (:300) |
| PA-118 | ¿La propuesta enviada por portal tiene validez jurídica como oferta en copropiedad, y qué plazo de cierre vale? ¿Qué papeles del consejo presiden la apertura y qué acta exige firma? | M43 Q-1 (:197), Q-3 (:199) |
| PA-119 | ¿Qué nivel de firma y validez (Ley 527) aplican a actas, contratos, poderes, comunicados y documentos de Drive? | M16 Q-1 (:324); M38 Q-3 (:209); `integracion-modulos-receitas-equipo.md` Q-6 (:407) |
| PA-120 | ¿Existe plazo legal para atender una solicitud de mantenimiento en zona común (Ley 675), o es decisión de la administración? | `analise-taskboard-dashi.md` Q-4 (:278) |
| PA-121 | ¿Qué tratamiento laboral aplica a la guardia 24×7 (remuneración y descanso)? | M33 Q-8 (:272) |
| PA-122 | ¿Qué copy de SLA comercial es válido? | M33 Q-5 (:269) |
| PA-123 | ¿Qué base legal (Ley 1581) y qué basis sustentan la geolocalización (geofence) de asistencia? | M39 Q-3 (:226) |

---

## 8. Fuera de E2 — G. Fiscal, NIIF y DIAN

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-124 | ¿Quién es el emisor de la factura electrónica: NIT de la copropiedad o de la administradora? | M13 Q-1 (:443); M31 Q-4 (:182) |
| PA-125 | ¿Qué régimen de documento soporte aplica por tipo de operación? | M13 Q-2 (:444) |
| PA-126 | ¿Qué calendario tributario aplica por tenant? ¿Qué obligaciones SST, DIAN, de seguro y de ascensor deben entrar en M44? | M13 Q-4 (:446); M44 Q-1 (:184) |
| PA-127 | ¿Es obligatorio el revisor fiscal por tenant? | M13 Q-6 (:448) |
| PA-128 | ¿Qué marco NIIF y qué PUC base aplican, y el mapeo es por copropiedad o plano único por país? ¿Qué parámetros de alta y depreciación aplican? ¿Qué regla de cierre exige NIIF y DIAN? | M13 Q-8 (:450), Q-12 (:454); M23 Q-3 (:299); M35 Q-6 (:230) |
| PA-129 | ¿Un extracto OFX o CSV tiene validez como prueba contable para NIIF y DIAN? | M35 Q-2 (:226) |
| PA-130 | ¿Qué tributación aplica a arriendos, concesiones y receita de publicidad, y quién retiene? | M51 Q-7 (:404); M49 Q-7 (:259); M50 Q-3 (:232); M29 Q-5 (:350) |
| PA-131 | ¿Existe límite de pago en efectivo que bloquee la salida de fondos en Colombia, y cuál es? | M45 Q-3 (:203) |

---

## 9. Fuera de E2 — H. Anti-fraude y expansión

| ID | Pregunta (es-CO) | Origen |
| --- | --- | --- |
| PA-132 | ¿Qué encuadre penal aplica a la administradora PH y cómo afecta qué alertas pueden generarse? | M53 Q-1 (:484) |
| PA-133 | ¿Qué responsabilidad solidaria recae sobre la administradora PJ y sus administradores, y qué retención aplica a `audit_log`? | M53 Q-2 (:485) |
| PA-134 | ¿Qué papel tienen la SIC y Supersociedades sobre PH, y existe sanción pública a administradora PH? ¿Las sanciones chilenas son referencia? | M53 Q-3 (:486), Q-4 (:487) |
| PA-135 | ¿Aplican la Ley 1480 y la competencia de la SIC a la plataforma y a sus contratos con residentes? | M53 Q-7 (:490) |
| PA-136 | ¿Qué límite de defamación y presunción aplica al uso de denuncias o prensa para generar señal sobre persona identificable? | M53 Q-6 (:489) |
| PA-137 | ¿Qué valor de limiar de cruzamento (D-3) aprueban CFO y Legal? | M53 Q-5 (:488) |
| PA-138 | ¿Cuál es el límite de bloqueo preventivo por agente antes de decisión humana? | M53 Q-10 (:493) |
| PA-139 | ¿Qué norma aplica en expansión a Argentina (Ley 941 y matrícula) y a México (Prosoc)? | M53 Q-8 (:491), Q-9 (:492) |

---

## 10. Fuera de E2 — I. Licencias, Computer Use y LF-44

| ID | Pregunta (es-CO) | Origen | Nota de regla interina |
| --- | --- | --- | --- |
| PA-140 | ¿Qué base legal (Ley 1581) y qué retención aplican a capturas de pantalla y a datos de personas fuera de la tarea del agente? *(Gate G-CU-LEGAL.)* | `ADR-023-computer-use.md` Q-CU-1 (:37, :72); `critico-consolidado.md:77` | D-O3(6). C5 minimización (ADR-023:37). |
| PA-141 | ¿Qué obligaciones y compatibilidad tienen PolyForm Noncommercial 1.0.0, GPL-3.0 (Sunshine/Moonlight) y AGPL-3.0 (ADR-021) para uso comercial, SaaS y fork? *(Gate LF-44.)* | M40 Q-3 (:212); M42 Q-4 (:282); `cluster-agentes-integracoes.md` (:71); `LotFontes.md:51` | **Sin regla de spec:** LotFontes:51 dice «Não decidido; sem parecer». Ver §12. |
| PA-142 | ¿Reimplementar el comportamiento observado de un upstream Apache-2.0, sin copiar código, exige atribución? | `analise-taskboard-dashi.md` Q-6 (:280); §4 (:27) | **Parcial:** solo recomendación B (:47). Ver §12. |
| PA-143 | ¿Puede usarse EventStoreDB para uso comercial propio? | `ADR-024-event-store-postgres.md:34` | **Sin Q-n:** ADR-024:34 rechaza la opción en esta fase; no bloquea la fase actual. Ver §12. |
| PA-144 | ¿Puede usarse el copy «auditoría de uso» sin promesa de SIEM? | M37 Q-4 (:218) | — |

---

## 11. Propuesta de change order (borrador para firma del CEO)

Las preguntas PA-30 a PA-144 quedan **fuera de E2**. Según la acta (E2), el asesor no las atiende sin change order firmado por el CEO. Este borrador no está firmado y no se envía.

```
Change order nº [__] — Ampliación de alcance E2 (acta asesor legal CO)
Alcance adicional: PA-30 a PA-144 de docs/programa/paquete-asesor-pendientes.md
Efecto: el asesor responde las preguntas listadas; no se emite parecer sobre
        el producto más allá de las preguntas; cada respuesta es insumo, no
        aprobación de feature.
Fecha / Firma CEO: [pendiente]    Fecha / Firma asesor: [pendiente]
```

Alternativa: confirmar E2 solo con PA-01 a PA-29 y mantener PA-30 a PA-144 abiertas bajo D-O3(6), sin envío al asesor.

Nota sobre M29 Q-1 (:346): la spec pide decidir un change order para temas de publicidad. Coincide con PA-52, PA-72 y PA-99. Requiere decisión del CEO.

---

## 12. Discrepancias y huecos (para decisión del CEO)

1. **Gates de la acta vs. ítems.** El frontmatter de la acta lista G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-PQRS, G-LEGAL-OPS y G-MIGRATION-ADMIN (parcial). Los ítems 2–6 de `paquete-revision-legal-externa.md` usan G-RH-TIME-ENGINE, G-DPA-BIO-STAFF, G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT y G-LEGAL-COBRANZA, que no aparecen en ese frontmatter. G-LEGAL-OPS aparece en el frontmatter de la acta pero no en la tabla de ítems del paquete. Se requiere confirmación del CEO.
2. **Estado de G-LEGAL-ASM.** PA-88 y PA-89 dependen de este gate. Su estado en `critico-consolidado.md` debe confirmarse antes de enviar.
3. **G-LEGAL-PQRS:** M5 Q-8 (:250) trata del estado de G-LEGAL-PQRS. Es decisión interna, no jurídica; no se incluye en el paquete.
4. **Sin regla interina de spec, solo D-O3(6):** PA-141 (LF-44: «Não decidido; sem parecer»), PA-142 (solo recomendación B de dashi), PA-143 (ADR-024 ya rechaza).
5. **Preguntas sin fila de spec:** PA-140 viene de ADR-023 (Q-CU-1) y PA-120 de `analise-taskboard-dashi.md` (Q-4). Ninguna corresponde a una fila de spec `Mxx`.

---

## Anexo A — Trazabilidad por módulo y preguntas no jurídicas

Formato: `Q-n → PA-xx`. Las Q-n no listadas, y las marcadas `—`, son no jurídicas (CTO, CFO, CEO, CHRO, COO u operación) y quedan fuera del paquete.

- M1: Q-2→PA-81; Q-3→PA-32; Q-8→PA-69; Q-9→PA-67.
- M2: Q-3→PA-31.
- M3: Q-4→PA-34; Q-5→PA-55; Q-6→PA-74; Q-7→PA-53, PA-54; Q-9→PA-78; Q-14→PA-67.
- M4: Q-1→PA-113; Q-2→PA-34; Q-3→PA-54.
- M5: Q-1→PA-23; Q-2→PA-24; Q-3→PA-27; Q-4→PA-69; Q-5→PA-25; Q-6→PA-69. Q-8 —.
- M6: Q-1→PA-73; Q-2→PA-75; Q-3→PA-39; Q-4→PA-65; Q-5→PA-66; Q-7→PA-75; Q-9→PA-67.
- M7: Q-1→PA-98; Q-4→PA-112; Q-5→PA-44; Q-6→PA-44; Q-7→PA-112; Q-9→PA-74.
- M8: Q-1→PA-102; Q-2→PA-101; Q-3→PA-36; Q-4→PA-102; Q-5→PA-74; Q-6→PA-15, PA-19; Q-7→PA-103; Q-8→PA-104.
- M9: Q-4→PA-36; Q-5→PA-37; Q-10→PA-38.
- M10: Q-1→PA-79; Q-2→PA-73, PA-80; Q-3→PA-82; Q-4→PA-81; Q-5→PA-81; Q-6→PA-79; Q-7→PA-82, PA-85; Q-8→PA-83; Q-9→PA-30.
- M11: Q-1→PA-33; Q-2→PA-35; Q-3→PA-29.
- M12: Q-1→PA-34; Q-2→PA-55.
- M13: Q-1→PA-124; Q-2→PA-125; Q-3→PA-30; Q-4→PA-126; Q-6→PA-127; Q-8→PA-128; Q-12→PA-128.
- M14: Q-1→PA-95; Q-2→PA-40; Q-3→PA-74.
- M15: Q-3→PA-82; Q-4→PA-43; Q-5→PA-73; Q-6→PA-68; Q-9→PA-77.
- M16: Q-1→PA-119; Q-2→PA-30; Q-3→PA-89; Q-4→PA-49; Q-6→PA-67; Q-7→PA-90; Q-8→PA-18.
- M17: Q-2→PA-88; Q-3→PA-88; Q-4→PA-74; Q-5→PA-46; Q-6→PA-88.
- M18: Q-1→PA-50; Q-2→PA-50; Q-3→PA-50; Q-4→PA-48.
- M19: Q-1→PA-64; Q-2→PA-39; Q-3→PA-73; Q-4→PA-66; Q-5→PA-64; Q-9→PA-62.
- M20: Q-1→PA-76; Q-2→PA-76; Q-3→PA-91; Q-4→PA-51; Q-5→PA-42; Q-8→PA-51.
- M21: Q-1→PA-56; Q-2→PA-34; Q-3→PA-73, PA-75; Q-4→PA-54; Q-5→PA-57; Q-6→PA-56.
- M22: Q-1→PA-94; Q-2→PA-94; Q-3→PA-15; Q-4→PA-73; Q-5→PA-19; Q-6→PA-94; Q-7→PA-18; Q-8→PA-17; Q-9→PA-30; Q-10→PA-94; Q-11→PA-16.
- M23: Q-3→PA-128; Q-4→PA-117; Q-5→PA-91; Q-6→PA-35.
- M24: Q-1→PA-30; Q-2→PA-91; Q-3→PA-35; Q-4→PA-116.
- M25: Q-1→PA-92; Q-2→PA-92; Q-3→PA-92; Q-4→PA-93; Q-5→PA-73; Q-6→PA-45; Q-7→PA-91; Q-8→PA-28.
- M26: Q-1→PA-30; Q-2→PA-114; Q-3→PA-35; Q-4→PA-116; Q-5→PA-115.
- M27: Q-1→PA-70; Q-2→PA-53; Q-3→PA-41; Q-4→PA-26; Q-8→PA-71.
- M28: Q-1→PA-30; Q-2→PA-21; Q-3→PA-35; Q-4→PA-71; Q-7→PA-67.
- M29: Q-2→PA-72; Q-3→PA-52; Q-4→PA-52; Q-5→PA-130; Q-6→PA-20; Q-7→PA-99. Q-1 → §11.
- M30: Q-1→PA-91; Q-2→PA-35; Q-3→PA-30; Q-4→PA-72.
- M31: Q-1→PA-01; Q-2→PA-02; Q-3→PA-03; Q-4→PA-124; Q-5→PA-04.
- M32: Q-1→PA-09; Q-2→PA-10; Q-3→PA-91; Q-4→PA-30; Q-5→PA-11; Q-6→PA-96; Q-7→PA-100; Q-8→PA-97; Q-9→PA-105; Q-10→PA-35; Q-11→PA-84.
- M33: Q-3→PA-41; Q-5→PA-122; Q-8→PA-121.
- M34: Q-1→PA-12; Q-2→PA-30; Q-3→PA-14; Q-5→PA-13.
- M35: Q-2→PA-129; Q-3→PA-36; Q-6→PA-128.
- M36: Q-1→PA-05; Q-2→PA-84; Q-3→PA-30. Q-5 —.
- M37: Q-1→PA-40; Q-3→PA-40; Q-4→PA-144.
- M38: Q-1→PA-49; Q-2→PA-49; Q-3→PA-119; Q-5→PA-67.
- M39: Q-1→PA-08; Q-2→PA-06; Q-3→PA-123.
- M40: Q-1→PA-47; Q-2→PA-47; Q-3→PA-141.
- M42: Q-1→PA-58; Q-2→PA-39; Q-4→PA-141.
- M43: Q-1→PA-118; Q-2→PA-30, PA-35; Q-3→PA-118.
- M44: Q-1→PA-126; Q-2→PA-74; Q-3→PA-30.
- M45: Q-1→PA-97; Q-2→PA-30; Q-3→PA-131.
- M46: Q-1→PA-86; Q-2→PA-85; Q-3→PA-87; Q-4→PA-86.
- M47: Q-2→PA-35.
- M48: Q-2→PA-35; Q-3→PA-30.
- M49: Q-1→PA-107; Q-2→PA-96; Q-3→PA-91; Q-5→PA-114; Q-6→PA-30; Q-7→PA-130.
- M50: Q-1→PA-107; Q-2→PA-109; Q-3→PA-130; Q-4→PA-109; Q-5→PA-110; Q-6→PA-109; Q-7→PA-111.
- M51: Q-1→PA-96; Q-2→PA-100; Q-3→PA-97; Q-4→PA-105; Q-5→PA-106; Q-6→PA-91; Q-7→PA-130; Q-8→PA-107; Q-9→PA-35; Q-11→PA-108.
- M52: Q-1→PA-07; Q-2→PA-59; Q-3→PA-06; Q-4→PA-60; Q-5→PA-60; Q-6→PA-61; Q-7→PA-59; Q-8→PA-58; Q-9→PA-57; Q-10→PA-58; Q-11→PA-74; Q-12→PA-57.
- M53: Q-1→PA-132; Q-2→PA-133; Q-3→PA-134; Q-4→PA-134; Q-5→PA-137; Q-6→PA-136; Q-7→PA-135; Q-8→PA-139; Q-9→PA-139; Q-10→PA-138; Q-KB-1→PA-63; Q-KB-2→PA-63; Q-KB-3→PA-62.
- Fuentes no-spec: `analise-taskboard-dashi.md` Q-1→PA-33, Q-2→PA-33, Q-3→PA-73, Q-4→PA-120, Q-5→PA-58, Q-6→PA-142; `analise-receitas-condominio.md` R6→PA-98, R7→PA-100 y PA-101, R8→PA-97; `ADR-023` Q-CU-1→PA-140; `ADR-024:34`→PA-143; `cluster-agentes-integracoes.md:71`→PA-141; `LotFontes.md:51`→PA-141; `critico-consolidado.md:77`→PA-140; `integracion-modulos-receitas-equipo.md` Q-6→PA-119; `multi-pais-nucleo-y-adaptadores.md`→PA-67; `mapa-superficies-fraude.md`→PA-62, PA-63; `competencia-ph-colombia.md` checklist→PA-22; `matriz-portal-transparencia-m32.md`→PA-11; `plantilla` §5→PA-17; `acta-tipo-traspaso-administradora.md`→PA-03; `anexo-biometria-colaborador-habeas.md`→PA-07; `disclaimers-compliance-m34-ui.md`→PA-13; `matriz-pqrs-tipos-plazos.md`→PA-23.

---

## Anexo B — Cifras

- Ocurrencias de `PENDENTE-ASESOR` en `docs/`: 498 (71 archivos); el conteo incluye menciones de reglas, no solo preguntas.
- Preguntas únicas consolidadas: 144 (PA-01 a PA-144).
- Dentro de E2: 29 (PA-01 a PA-29).
- Fuera de E2: 115 (PA-30 a PA-144).
- Sin regla de spec (solo D-O3(6)): PA-141, PA-142, PA-143.
