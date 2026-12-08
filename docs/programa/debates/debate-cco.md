---
title: Debate CCO — marketplace, ads y medios indoor
status: accepted
locale: pt-BR
rounds: 6
module_focus: M20,M27,M28,M29,M30
detalle_es_co: docs/programa/debates/debate-cco-detalle-es-co.md
---

# Debate CCO (6 rodadas)

**Transcrição expandida (rodadas 1–6, DPT-16, anexo gates):** [debate-cco-detalle-es-co.md](debate-cco-detalle-es-co.md).

Base competitiva: **Vecindapp** (comunidade), apps com QR/ads leves; moat GestiaPH **D11** M20, **D15** M27–M30. Sem equivalente directo «ads PH» na matriz — superconjunto.

## R1 — Medios indoor M20

**CCO propõe:** Cartelería ligada avisos M6; competidor regional prática shopping/PH.

**Crítico:** (1) G-MEDIA legal copy. (2) Slots comerciais = G-ADS overlap. (3) Acta CEO slots.

**Decisão:** Default só avisos conjunto; comercial opt-in M29.

## R2 — Vitrine profissionais M27

**CCO propõe:** Agregar prestadores M24 opt-in; paridade mental «marketplace serviços» sem competir iFood.

**Crítico:** (1) G-MARKETPLACE Habeas. (2) Sem certificar prestador. (3) OK opt-in.

**Decisão:** Badge «registrado en conjunto» não «aprovado GestiaPH».

## R3 — Directorio administradoras M28

**CCO propõe:** B2B vitrine L1 licenciadas para conjuntos autogestionados escolherem admin — único no inventário CO.

**Crítico:** (1) Conflito interesse patrocinio. (2) Label patrocinado obligatorio. (3) Legal MSA.

**Decisão:** Badge «Patrocinado» — [modulo-directorio-administradoras-licenciadas](../../product/modulo-directorio-administradoras-licenciadas.md) §Patrocinio.

## R4 — Ads M29 + parceiros M30

**CCO propõe:** Inventário app residente; conjunto aprova campanha; paridad apps MX promovem parceiros locais.

**Crítico:** (1) G-ADS setores restringidos (finance predatory). (2) Menores. (3) OK aprobación conjunto.

**Decisão:** Checklist en [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md) §Checklist publicación.

## R5 — Revenue share

**CCO propõe:** Modelo híbrido CMO — fee plataforma + parte conjunto; não competir precio SIPHO core ERP.

**Crítico:** (1) Pricing doc CMO. (2) Transparencia M32 publicación ingresos ads? (3) Opcional portal.

**Decisão:** Reporting ads em DB-B financeiro agregado; detalhe M35 L2.

## R6 — Síntesis CCO

Wireframes M27–M30 ✅. Gates G-MEDIA, G-MARKETPLACE, G-ADS. Status `accepted` (CEO 2026-12-08).

---

---
title: Debate CCO — Marketplace, medios y monetización B2B2C
status: draft
locale: es-CO
role: cco
rodadas: 6
anexo_gates: G-MARKETPLACE, G-ADS, G-MEDIA
fecha: 2026-12-08
wave: CEO-sync-C
run_id: run_977cafea0571
references:
  - docs/product/modulo-ecossistema-marketplace.md
  - docs/product/modulo-medios-indoor.md
  - docs/product/modulo-vitrine-profissionais.md
  - docs/product/modulo-directorio-administradoras-licenciadas.md
  - docs/product/modulo-plataforma-publicidad-ads.md
  - docs/product/modulo-catalogo-parceiros-app.md
  - docs/programa/gtm-es-co.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/critico-consolidado.md
  - docs/product/posicionamento-soma-competidores.md
---

# Debate CCO — monetización B2B2C (M20, M27–M30)

**Rol:** Chief Commercial Officer — marketplace, medios indoor, ads y revenue share con el conjunto.  
**Alcance:** documentación y postura comercial; **sin** código ni integración prod con ad servers.  
**Moats de referencia:** **D11** (inventario media + datos first-party PH), **D15** (marketplace cerrado con moderación del conjunto).  
**Decisión producto transversal:** **DPT-16** — un solo inventario de anuncios con reglas por superficie.

Formato por rodada: **postura CCO** → **Crítico (3 bullets)** → **decisión**.

---

## Rodada 1 — Inventario Ads unificado (app residente, M6, M20, M28)

### Postura CCO

Un solo **inventario lógico** (`ad_inventory_slot`) por `coproperty_id`, con **políticas por superficie**:

| Superficie | ID módulo | Tipos permitidos (v1 doc) | Programática RTB |
| --- | --- | --- | --- |
| App residente — home secundario | M30 catálogo + banners | Patrocinio **copropiedad**; partners **aprobados por admin** | **Prohibido** |
| Comunicaciones — pie patrocinado opcional | **M6** | Aviso institucional + patrocinio explícito rotulado «Patrocinio» | **Prohibido** |
| Pantallas lobby / ascensor | **M20** medios indoor | Playlist editorial del conjunto + slots **directos** GestiaPH o anunciante local | **Prohibido por defecto** ([modulo-medios-indoor.md](../../product/modulo-medios-indoor.md)) |
| Directorio administradoras | **M28** | Listing **patrocinado** (B2B), sin pixel tracking cross-tenant | **Prohibido** |

**DPT-16:** una campaña se define una vez; el admin PH marca en qué superficies aplica; legal revisa copy «patrocinio» y Habeas Data antes de GA.

```mermaid
flowchart LR
  C[Campaña DPT-16] --> P{Política por superficie}
  P --> M6[M6 patrocinio rotulado]
  P --> M20[M20 playlist directa]
  P --> M28[M28 listing B2B]
  P --> M30[M30 banner contextual]
```

### Crítico (3 bullets)

- Mezclar M6 (canal operativo) con ads sin gate **G-ADS** convierte avisos de mora/PQRS en espacio comercial — pérdida de confianza residente.
- Inventario «unificado» sin separación técnica por `coproperty_id` en analytics es vector de fuga cross-tenant (CTO).
- M28 listing patrocinado + lenguaje de «recomendación» activa riesgo de responsabilidad civil y publicidad engañosa (legal CO).

### Decisión

- **Sí** inventario único a nivel de **gestión comercial** (una campaña, múltiples superficies elegibles).
- **No** RTB/programática en ninguna superficie en **Capa B**; M20 refuerza prohibición explícita en spec.
- M6: patrocinio solo en plantillas **no críticas** (nunca en alertas PQRS/mora) y con toggle **off** por defecto.
- Gate nuevo propuesto: **G-ADS** (legal + CMO + CCO) antes de primer copropietario ve patrocinio.

---

## Rodada 2 — Opt-in vitrine M27 desde M24 — privacidad y calidad

### Postura CCO

- **M27 Vitrine de profesionales** (plomero, electricista, abogado vecino, etc.) **no** se activa en onboarding base.
- **Prerrequisito comercial:** conjunto con **M24** (comunicaciones transaccionales maduras — stub Capa A, BSP Capa B) **y** política de datos publicada.
- **Opt-in en dos capas:**
  1. **Consejo/admin** habilita módulo y reglas (categorías, tarifa de listado, moderación).
  2. **Profesional** publica perfil con consentimiento explícito (finalidad, datos visibles, contacto).

**Privacidad:** teléfono/WhatsApp del profesional visible solo si el residente solicita contacto (no scraping en listado público). Sin datos de menores en perfiles.

**Calidad:** score mínimo = verificación documento + al menos un trabajo referenciado **moderado** por admin; sin «estrellas» importadas de Google sin permiso.

### Crítico (3 bullets)

- «Desde M24» puede venderse antes de BSP estable — vitrine llena de spam si el canal de denuncia no existe.
- Opt-in doble sin UX clara genera listados huérfanos y responsabilidad del conjunto por proveedor dañino.
- Profesionales gratis al inicio destruye ARPA; profesionales pagos sin densidad de residentes frustra comprador B2B.

### Decisión

- Vitrine **Capa B** solo tras checklist: M24 operativo + política datos + moderador designado.
- **Capa A/demo:** vitrine mock con datos ficticios, sin checkout ni contacto real.
- Pricing vitrine: ver [gtm-es-co.md](../gtm-es-co.md) § Capas B/C — listado básico incluido en licencia PH; **destacado** es add-on Capa C.

---

## Rodada 3 — M28 B2B — licencias y disclaimers vs recomendación

### Postura CCO

**M28 Directorio de administradoras licenciadas** es **B2B puro** (administrador → administrador / constructor / proveedor corporativo):

- Listado muestra **hechos verificables:** NIT, matrícula/licencia cuando el tenant aporte documento, años en portafolio **declarados**, copropiedades gestionadas en GestiaPH (conteo agregado sin PII).
- **Disclaimers obligatorios (es-CO):**
  - «GestiaPH **no** certifica la idoneidad legal de la administración; el contratante debe verificar matrícula y referencias.»
  - «Orden de listado pagado se indica como **Patrocinio**; no implica mejor desempeño.»
- **Prohibido:** badges «Recomendado por GestiaPH» salvo programa formal con criterios publicados y revisión legal (**post Capa C**).

**Licencias:** campo estructurado `license_document_upload` + estado `pending_review` / `verified_doc` (humano en v1); estado `verified` **no** equivale a abogado.

### Crítico (3 bullets)

- Directorio sin verificación humana se convierte en páginas amarillas de phishing a administradoras pequeñas.
- Ranking patrocinado sin etiqueta clara es publicidad engañosa (SIC).
- Competidor con «sello de confianza» presiona copy ilegal si no tenemos disclaimers visibles above the fold.

### Decisión

- M28 **Capa B:** listados orgánicos + patrocinio etiquetado; verificación documental manual en piloto.
- **Capa C:** programa «Partner verificado» solo con criterios escritos + **G-LEGAL-MKT**.
- Cero lenguaje de recomendación implícita en UI; CTA: «Solicitar propuesta» no «Contratar mejor administradora».

---

## Rodada 4 — M30 residente — moderación conjunto + revenue share

### Postura CCO

**M30 Catálogo de parceiros en app residente** (ofertas locales, servicios del conjunto, convenios):

- Todo listing pasa por cola **moderación admin PH** (aprobar / rechazar / pedir cambios).
- **Revenue share** modelo **Capa C** (no obligatorio Capa B):
  - % sobre venta atribuida (cupón/código) o fee fijo por campaña acordado en anexo al MSA del conjunto.
  - GestiaPH factura comisión; conjunto recibe reparto según contrato — **sin** prometer ingreso mínimo en marketing.
- Transparencia residente: «Beneficio al conjunto» en copy del cupón; no ocultar patrocinio.

**Relación M27:** M27 = profesionales; M30 = ofertas/comercio; un profesional puede enlazar oferta en M30 tras moderación.

### Crítico (3 bullets)

- Revenue share sin contabilidad clara (CFO) mezcla recaudo Wompi con ingresos publicitarios del conjunto.
- Moderación voluntaria colapsa en conjuntos sin personal — catálogo caduca o se llena de scams.
- Residente percibe app «comercializada» si M30 banners compiten con PQRS en home — churn adopción (&lt;60 % meta CMO).

### Decisión

- **Capa B:** catálogo sin revenue share; máximo N ofertas activas (p. ej. 10) y sin banner home hasta adopción &gt;60 %.
- **Capa C:** revenue share con anexo fiscal + reporte mensual PDF al consejo.
- Moderación: SLA interno 5 días hábiles; sin SLA legal al copropietario.

---

## Rodada 5 — G-MARKETPLACE, G-ADS, G-MEDIA — criterios de apertura

### Postura CCO

| Gate | Abre qué | Criterios GO (resumen) |
| --- | --- | --- |
| **G-MARKETPLACE** | M27 vitrine + M30 catálogo (listados, sin ads pagados externos) | M24 Capa B en piloto; moderador nombrado; política datos; adopción residente ≥40 % en piloto |
| **G-ADS** | M29 plataforma ads + patrocinio M6/M30/M28 pagado | G-LEGAL-MKT ampliado (patrocinio, menores, datos); inventario DPT-16; **sin** ad server prod |
| **G-MEDIA** | M20 medios indoor en producción (hardware + playlist) | Pantalla piloto instalada; playlist editorial 2 semanas sin programática; prohibición RTB en contrato hardware |

**Alineación G-SCOPE** ([gtm-es-co.md](../gtm-es-co.md)):

- **Capa A:** cero monetización B2B2C real; wireframes y demos.
- **Capa B:** licencia PH + vitrine/catálogo opt-in; M20 solo **editorial**; M29 **cerrado**.
- **Capa C:** M28 patrocinio B2B, M29 campañas directas, revenue share M30, optional premium M27.

```mermaid
flowchart TD
  A[Capa A demo] --> B[Capa B operación PH]
  B --> GM[G-MARKETPLACE]
  GM --> C[Capa C moat comercial]
  C --> GA[G-ADS]
  C --> GI[G-MEDIA]
```

### Crítico (3 bullets)

- Tres gates nuevos sin owner en `critico-consolidado.md` quedan en papel mojado.
- Abrir G-MARKETPLACE antes de G-TENANT/RLS es riesgo reputacional bajo.
- G-MEDIA sin límite de frecuencia de anuncios en lobby molesta consejos premium.

### Decisión

- **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** registrados en [critico-consolidado.md](../critico-consolidado.md); fichas en anexo (wave C).
- Ninguna venta comercial de «ingresos por pantallas» hasta **G-MEDIA** cumplido.
- Límite doc: máx. 1 slot patrocinado cada 10 piezas editoriales en M20 v1.

---

## Anexo — Gates CCO (canónico `programa/debates/debate-cco.md`)

Fuente nomenclatura flat **debate-cco.md** + tabla maestra [critico-consolidado.md](../critico-consolidado.md). Cada gate: criterios GO → **Crítico simulado (3 bullets)** → decisión.

### Gate G-MARKETPLACE

**Abre:** M27 vitrine + M30 catálogo (listados; sin ads pagados externos ni revenue share).

| # | Criterio GO |
| --- | --- |
| 1 | **G-TENANT** y **G-LEGAL-MSA** cumplidos en tenant piloto |
| 2 | **M24** comunicaciones en **Capa B** (no solo stub) |
| 3 | Moderador PH designado y política de datos publicada |
| 4 | Adopción residente ≥40 % unidades en piloto |
| 5 | Runbook moderación (aprobar/rechazar; expiración listings) documentado |

**Crítico simulado (3 bullets):**

- Listar vitrine sin RLS probado expone teléfonos de profesionales a otro conjunto si hay bug de tenant — incidente Ley 1581.
- Activar M27 sin M24 deja denuncias de fraude sin canal transaccional — reputación GestiaPH en el conjunto piloto.
- «Marketplace incluido» en contrato Capa B sin límite de listados abre soporte infinito en conjuntos de 400 unidades.

**Decisión:** NO-GO comercial M27/M30 hasta checklist 1–5; Capa A demo con datos ficticios permitida sin este gate.

---

### Gate G-ADS

**Abre:** M29 ads gestionados; patrocinio **pagado** en M6 (plantillas no críticas), M28, M30; inventario **DPT-16**.

| # | Criterio GO |
| --- | --- |
| 1 | **G-MARKETPLACE** cumplido |
| 2 | **G-LEGAL-MKT** ampliado: patrocinio, menores, datos in-app (revisión legal CO) |
| 3 | Checklist DPT-16: rotulado «Patrocinio»; sin RTB/programática |
| 4 | Política: M6 patrocinio **off** por defecto; nunca en alertas PQRS/mora |
| 5 | **Sin** integración prod ad server (v1 documental cumplida) |

**Crítico simulado (3 bullets):**

- Primera campaña local sin revisión legal convierte copy de «beneficio al conjunto» en promesa de ingreso — demanda del consejo.
- Segmentar «residentes morosos» para ads sería uso indebido de cartera — bloquear en política de producto antes de código.
- CMO publica CPM en web antes de CFO y soporte → ventas tóxicas con margen negativo.

**Decisión:** NO-GO **M29** y patrocinio pagado hasta 1–5; narrativa landing sin «monetiza tu app» hasta **G-ADS**.

---

### Gate G-MEDIA

**Abre:** M20 medios indoor en producción (hardware + software playlist).

| # | Criterio GO |
| --- | --- |
| 1 | Pantalla piloto instalada con partner hardware acordado |
| 2 | **2 semanas** playlist solo **editorial** (avisos conjunto) sin incidentes |
| 3 | Contrato hardware + anexo: **prohibición ads programática (RTB)** por defecto |
| 4 | Consejo/admin informado por escrito (patrocinio futuro opcional Capa C) |
| 5 | Límite v1: máx. 1 slot patrocinado / 10 piezas editoriales |

**Crítico simulado (3 bullets):**

- Vender «pantallas que pagan la cuota» antes del piloto editorial genera churn si el primer mes no hay ingresos.
- Abrir RTB «solo en lobby» rompe moat D11 y mezcla contenido del conjunto con anuncios no moderados.
- Hardware sin ACL MQTT separado — riesgo cross-tenant en playlist remota (dependencia **G-HW-OEM** / **G-TENANT**).

**Decisión:** NO-GO venta comercial M20 y slots patrocinados hasta 1–5; excepción programática solo acta CEO + **G-ADS** + legal.

---

## Rodada 6 — Síntesis + correcciones documentales

### Síntesis CCO

1. **Un inventario comercial (DPT-16)** con superficies M6, M20, M28, M30/M29 — **sin programática por defecto**, especialmente **M20**.
2. **Vitrine M27** tras **M24** + doble opt-in; calidad y privacidad antes de ARPA.
3. **M28** es directorio B2B con disclaimers fuertes; nunca «recomendación» sin programa legal.
4. **M30** moderación conjunto + revenue share solo **Capa C**.
5. **Pricing** narrado en `gtm-es-co.md` Capas B/C; add-ons marketplace no sustituyen licencia núcleo.
6. **Reconciliación IDs:** borrador CTO que asignaba M27–M30 a «marketplace conjunto / dashboards» queda **obsoleto** para producto comercial; ver tabla en [modulo-ecossistema-marketplace.md](../../product/modulo-ecossistema-marketplace.md). Dashboards integrados permanecen **M14** + extensiones M21–M26.

### Correcciones aplicadas (este dispatch)

| Archivo | Cambio |
| --- | --- |
| `modulo-ecossistema-marketplace.md` | Hub + tabla IDs CCO + gates |
| `modulo-medios-indoor.md` | Prohibición programática M20 reforzada |
| `modulo-vitrine-profissionais.md` | Opt-in M24, pricing Capa B/C |
| `modulo-directorio-administradoras-licenciadas.md` | Disclaimers B2B |
| `modulo-plataforma-publicidad-ads.md` | M29 + DPT-16, sin ad server prod |
| `modulo-catalogo-parceiros-app.md` | M30 moderación + revenue share |
| `gtm-es-co.md` | § Capas B/C marketplace |
| `wireframes-texto-m27-m30-marketplace.md` | Flujos texto es-CO |
| `critico-consolidado.md` | Gates G-MARKETPLACE, G-ADS, G-MEDIA |

### Crítico (3 bullets)

- Reconciliar catálogo CTO (`gestiaph-cto`) en merge CEO o seguirán dos verdades en RFP.
- D11/D15 en [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) (worktree CCO); validar merge único en main.
- Sin piloto conjunto voluntario, toda la narrativa Capa C es hipótesis.

### Decisión

- **Congelar** semántica comercial M20, M27–M30 como en módulos producto de este worktree.
- CEO: merge + actualizar `catalogo-modulos.md` principal y blueprint con nota de mapeo DB-E.
- Piloto comercial marketplace: **Ola 5** documental (post E4), sin código hasta mandato CEO.

---

## Proposta CCO → Crítico → decisão final

**Proposta CCO (3 bullets ejecutivos):**

1. Monetizar PH como **B2B2C cerrado**: licencia administradora (Capa B) + vitrine/catálogo opt-in; ingresos compartidos y ads solo Capa C con gates.
2. **Diferenciar** con inventario first-party (M20 + app) **sin** programática RTB — moat **D11/D15** frente a redes abiertas.
3. **Unificar** campañas en DPT-16 con legal/marketing antes de cualquier «patrocinio» en M6.

**Crítico (3 bullets):**

- Riesgo #1: sobreprometer ingresos por pantallas a consejos ansiosos por cuota de administración.
- Riesgo #2: M28/M30 sin moderación humana = scams con marca GestiaPH en el medio.
- Riesgo #3: scope creep ads empuja integración ad tech antes de G-PAY y G-TENANT.

**Decisión programa:**

- **Aprobado** el marco Capa B/C y gates G-MARKETPLACE / G-ADS / G-MEDIA para documentación.
- **Bloqueado** implementación y venta de programática M20 y M29 self-serve hasta revisión legal y piloto.
- **Siguiente:** CEO merge; Legal ext. revisa disclaimers M28 y checklist patrocinio (extensión rodada 5 debate-legal).

---

*Documento interno debate comercial. Validar afirmaciones de publicidad y datos con asesor jurídico CO antes de copy público.*

---

---
title: Debate CCO — Marketplace, medios y monetización B2B2C
status: draft
locale: es-CO
role: cco
rodadas: 6
anexo_gates: G-MARKETPLACE, G-ADS, G-MEDIA
fecha: 2026-12-08
wave: CEO-sync-C
run_id: run_977cafea0571
references:
  - docs/product/modulo-ecossistema-marketplace.md
  - docs/product/modulo-medios-indoor.md
  - docs/product/modulo-vitrine-profissionais.md
  - docs/product/modulo-directorio-administradoras-licenciadas.md
  - docs/product/modulo-plataforma-publicidad-ads.md
  - docs/product/modulo-catalogo-parceiros-app.md
  - docs/programa/gtm-es-co.md
  - docs/programa/debates/debate-legal.md
  - docs/programa/debates/debate-critic.md
  - docs/programa/critico-consolidado.md
  - docs/product/posicionamento-soma-competidores.md
---

# Debate CCO — monetización B2B2C (M20, M27–M30)

**Rol:** Chief Commercial Officer — marketplace, medios indoor, ads y revenue share con el conjunto.  
**Alcance:** documentación y postura comercial; **sin** código ni integración prod con ad servers.  
**Moats de referencia:** **D11** (inventario media + datos first-party PH), **D15** (marketplace cerrado con moderación del conjunto).  
**Decisión producto transversal:** **DPT-16** — un solo inventario de anuncios con reglas por superficie.

Formato por rodada: **postura CCO** → **Crítico (3 bullets)** → **decisión**.

---

## Rodada 1 — Inventario Ads unificado (app residente, M6, M20, M28)

### Postura CCO

Un solo **inventario lógico** (`ad_inventory_slot`) por `coproperty_id`, con **políticas por superficie**:

| Superficie | ID módulo | Tipos permitidos (v1 doc) | Programática RTB |
| --- | --- | --- | --- |
| App residente — home secundario | M30 catálogo + banners | Patrocinio **copropiedad**; partners **aprobados por admin** | **Prohibido** |
| Comunicaciones — pie patrocinado opcional | **M6** | Aviso institucional + patrocinio explícito rotulado «Patrocinio» | **Prohibido** |
| Pantallas lobby / ascensor | **M20** medios indoor | Playlist editorial del conjunto + slots **directos** GestiaPH o anunciante local | **Prohibido por defecto** ([modulo-medios-indoor.md](../../product/modulo-medios-indoor.md)) |
| Directorio administradoras | **M28** | Listing **patrocinado** (B2B), sin pixel tracking cross-tenant | **Prohibido** |

**DPT-16:** una campaña se define una vez; el admin PH marca en qué superficies aplica; legal revisa copy «patrocinio» y Habeas Data antes de GA.

```mermaid
flowchart LR
  C[Campaña DPT-16] --> P{Política por superficie}
  P --> M6[M6 patrocinio rotulado]
  P --> M20[M20 playlist directa]
  P --> M28[M28 listing B2B]
  P --> M30[M30 banner contextual]
```

### Crítico (3 bullets)

- Mezclar M6 (canal operativo) con ads sin gate **G-ADS** convierte avisos de mora/PQRS en espacio comercial — pérdida de confianza residente.
- Inventario «unificado» sin separación técnica por `coproperty_id` en analytics es vector de fuga cross-tenant (CTO).
- M28 listing patrocinado + lenguaje de «recomendación» activa riesgo de responsabilidad civil y publicidad engañosa (legal CO).

### Decisión

- **Sí** inventario único a nivel de **gestión comercial** (una campaña, múltiples superficies elegibles).
- **No** RTB/programática en ninguna superficie en **Capa B**; M20 refuerza prohibición explícita en spec.
- M6: patrocinio solo en plantillas **no críticas** (nunca en alertas PQRS/mora) y con toggle **off** por defecto.
- Gate nuevo propuesto: **G-ADS** (legal + CMO + CCO) antes de primer copropietario ve patrocinio.

---

## Rodada 2 — Opt-in vitrine M27 desde M24 — privacidad y calidad

### Postura CCO

- **M27 Vitrine de profesionales** (plomero, electricista, abogado vecino, etc.) **no** se activa en onboarding base.
- **Prerrequisito comercial:** conjunto con **M24** (comunicaciones transaccionales maduras — stub Capa A, BSP Capa B) **y** política de datos publicada.
- **Opt-in en dos capas:**
  1. **Consejo/admin** habilita módulo y reglas (categorías, tarifa de listado, moderación).
  2. **Profesional** publica perfil con consentimiento explícito (finalidad, datos visibles, contacto).

**Privacidad:** teléfono/WhatsApp del profesional visible solo si el residente solicita contacto (no scraping en listado público). Sin datos de menores en perfiles.

**Calidad:** score mínimo = verificación documento + al menos un trabajo referenciado **moderado** por admin; sin «estrellas» importadas de Google sin permiso.

### Crítico (3 bullets)

- «Desde M24» puede venderse antes de BSP estable — vitrine llena de spam si el canal de denuncia no existe.
- Opt-in doble sin UX clara genera listados huérfanos y responsabilidad del conjunto por proveedor dañino.
- Profesionales gratis al inicio destruye ARPA; profesionales pagos sin densidad de residentes frustra comprador B2B.

### Decisión

- Vitrine **Capa B** solo tras checklist: M24 operativo + política datos + moderador designado.
- **Capa A/demo:** vitrine mock con datos ficticios, sin checkout ni contacto real.
- Pricing vitrine: ver [gtm-es-co.md](../gtm-es-co.md) § Capas B/C — listado básico incluido en licencia PH; **destacado** es add-on Capa C.

---

## Rodada 3 — M28 B2B — licencias y disclaimers vs recomendación

### Postura CCO

**M28 Directorio de administradoras licenciadas** es **B2B puro** (administrador → administrador / constructor / proveedor corporativo):

- Listado muestra **hechos verificables:** NIT, matrícula/licencia cuando el tenant aporte documento, años en portafolio **declarados**, copropiedades gestionadas en GestiaPH (conteo agregado sin PII).
- **Disclaimers obligatorios (es-CO):**
  - «GestiaPH **no** certifica la idoneidad legal de la administración; el contratante debe verificar matrícula y referencias.»
  - «Orden de listado pagado se indica como **Patrocinio**; no implica mejor desempeño.»
- **Prohibido:** badges «Recomendado por GestiaPH» salvo programa formal con criterios publicados y revisión legal (**post Capa C**).

**Licencias:** campo estructurado `license_document_upload` + estado `pending_review` / `verified_doc` (humano en v1); estado `verified` **no** equivale a abogado.

### Crítico (3 bullets)

- Directorio sin verificación humana se convierte en páginas amarillas de phishing a administradoras pequeñas.
- Ranking patrocinado sin etiqueta clara es publicidad engañosa (SIC).
- Competidor con «sello de confianza» presiona copy ilegal si no tenemos disclaimers visibles above the fold.

### Decisión

- M28 **Capa B:** listados orgánicos + patrocinio etiquetado; verificación documental manual en piloto.
- **Capa C:** programa «Partner verificado» solo con criterios escritos + **G-LEGAL-MKT**.
- Cero lenguaje de recomendación implícita en UI; CTA: «Solicitar propuesta» no «Contratar mejor administradora».

---

## Rodada 4 — M30 residente — moderación conjunto + revenue share

### Postura CCO

**M30 Catálogo de parceiros en app residente** (ofertas locales, servicios del conjunto, convenios):

- Todo listing pasa por cola **moderación admin PH** (aprobar / rechazar / pedir cambios).
- **Revenue share** modelo **Capa C** (no obligatorio Capa B):
  - % sobre venta atribuida (cupón/código) o fee fijo por campaña acordado en anexo al MSA del conjunto.
  - GestiaPH factura comisión; conjunto recibe reparto según contrato — **sin** prometer ingreso mínimo en marketing.
- Transparencia residente: «Beneficio al conjunto» en copy del cupón; no ocultar patrocinio.

**Relación M27:** M27 = profesionales; M30 = ofertas/comercio; un profesional puede enlazar oferta en M30 tras moderación.

### Crítico (3 bullets)

- Revenue share sin contabilidad clara (CFO) mezcla recaudo Wompi con ingresos publicitarios del conjunto.
- Moderación voluntaria colapsa en conjuntos sin personal — catálogo caduca o se llena de scams.
- Residente percibe app «comercializada» si M30 banners compiten con PQRS en home — churn adopción (&lt;60 % meta CMO).

### Decisión

- **Capa B:** catálogo sin revenue share; máximo N ofertas activas (p. ej. 10) y sin banner home hasta adopción &gt;60 %.
- **Capa C:** revenue share con anexo fiscal + reporte mensual PDF al consejo.
- Moderación: SLA interno 5 días hábiles; sin SLA legal al copropietario.

---

## Rodada 5 — G-MARKETPLACE, G-ADS, G-MEDIA — criterios de apertura

### Postura CCO

| Gate | Abre qué | Criterios GO (resumen) |
| --- | --- | --- |
| **G-MARKETPLACE** | M27 vitrine + M30 catálogo (listados, sin ads pagados externos) | M24 Capa B en piloto; moderador nombrado; política datos; adopción residente ≥40 % en piloto |
| **G-ADS** | M29 plataforma ads + patrocinio M6/M30/M28 pagado | G-LEGAL-MKT ampliado (patrocinio, menores, datos); inventario DPT-16; **sin** ad server prod |
| **G-MEDIA** | M20 medios indoor en producción (hardware + playlist) | Pantalla piloto instalada; playlist editorial 2 semanas sin programática; prohibición RTB en contrato hardware |

**Alineación G-SCOPE** ([gtm-es-co.md](../gtm-es-co.md)):

- **Capa A:** cero monetización B2B2C real; wireframes y demos.
- **Capa B:** licencia PH + vitrine/catálogo opt-in; M20 solo **editorial**; M29 **cerrado**.
- **Capa C:** M28 patrocinio B2B, M29 campañas directas, revenue share M30, optional premium M27.

```mermaid
flowchart TD
  A[Capa A demo] --> B[Capa B operación PH]
  B --> GM[G-MARKETPLACE]
  GM --> C[Capa C moat comercial]
  C --> GA[G-ADS]
  C --> GI[G-MEDIA]
```

### Crítico (3 bullets)

- Tres gates nuevos sin owner en `critico-consolidado.md` quedan en papel mojado.
- Abrir G-MARKETPLACE antes de G-TENANT/RLS es riesgo reputacional bajo.
- G-MEDIA sin límite de frecuencia de anuncios en lobby molesta consejos premium.

### Decisión

- **G-MARKETPLACE**, **G-ADS**, **G-MEDIA** registrados en [critico-consolidado.md](../critico-consolidado.md); fichas en anexo (wave C).
- Ninguna venta comercial de «ingresos por pantallas» hasta **G-MEDIA** cumplido.
- Límite doc: máx. 1 slot patrocinado cada 10 piezas editoriales en M20 v1.

---

## Anexo — Gates CCO (canónico `programa/debates/debate-cco.md`)

Fuente nomenclatura flat **debate-cco.md** + tabla maestra [critico-consolidado.md](../critico-consolidado.md). Cada gate: criterios GO → **Crítico simulado (3 bullets)** → decisión.

### Gate G-MARKETPLACE

**Abre:** M27 vitrine + M30 catálogo (listados; sin ads pagados externos ni revenue share).

| # | Criterio GO |
| --- | --- |
| 1 | **G-TENANT** y **G-LEGAL-MSA** cumplidos en tenant piloto |
| 2 | **M24** comunicaciones en **Capa B** (no solo stub) |
| 3 | Moderador PH designado y política de datos publicada |
| 4 | Adopción residente ≥40 % unidades en piloto |
| 5 | Runbook moderación (aprobar/rechazar; expiración listings) documentado |

**Crítico simulado (3 bullets):**

- Listar vitrine sin RLS probado expone teléfonos de profesionales a otro conjunto si hay bug de tenant — incidente Ley 1581.
- Activar M27 sin M24 deja denuncias de fraude sin canal transaccional — reputación GestiaPH en el conjunto piloto.
- «Marketplace incluido» en contrato Capa B sin límite de listados abre soporte infinito en conjuntos de 400 unidades.

**Decisión:** NO-GO comercial M27/M30 hasta checklist 1–5; Capa A demo con datos ficticios permitida sin este gate.

---

### Gate G-ADS

**Abre:** M29 ads gestionados; patrocinio **pagado** en M6 (plantillas no críticas), M28, M30; inventario **DPT-16**.

| # | Criterio GO |
| --- | --- |
| 1 | **G-MARKETPLACE** cumplido |
| 2 | **G-LEGAL-MKT** ampliado: patrocinio, menores, datos in-app (revisión legal CO) |
| 3 | Checklist DPT-16: rotulado «Patrocinio»; sin RTB/programática |
| 4 | Política: M6 patrocinio **off** por defecto; nunca en alertas PQRS/mora |
| 5 | **Sin** integración prod ad server (v1 documental cumplida) |

**Crítico simulado (3 bullets):**

- Primera campaña local sin revisión legal convierte copy de «beneficio al conjunto» en promesa de ingreso — demanda del consejo.
- Segmentar «residentes morosos» para ads sería uso indebido de cartera — bloquear en política de producto antes de código.
- CMO publica CPM en web antes de CFO y soporte → ventas tóxicas con margen negativo.

**Decisión:** NO-GO **M29** y patrocinio pagado hasta 1–5; narrativa landing sin «monetiza tu app» hasta **G-ADS**.

---

### Gate G-MEDIA

**Abre:** M20 medios indoor en producción (hardware + software playlist).

| # | Criterio GO |
| --- | --- |
| 1 | Pantalla piloto instalada con partner hardware acordado |
| 2 | **2 semanas** playlist solo **editorial** (avisos conjunto) sin incidentes |
| 3 | Contrato hardware + anexo: **prohibición ads programática (RTB)** por defecto |
| 4 | Consejo/admin informado por escrito (patrocinio futuro opcional Capa C) |
| 5 | Límite v1: máx. 1 slot patrocinado / 10 piezas editoriales |

**Crítico simulado (3 bullets):**

- Vender «pantallas que pagan la cuota» antes del piloto editorial genera churn si el primer mes no hay ingresos.
- Abrir RTB «solo en lobby» rompe moat D11 y mezcla contenido del conjunto con anuncios no moderados.
- Hardware sin ACL MQTT separado — riesgo cross-tenant en playlist remota (dependencia **G-HW-OEM** / **G-TENANT**).

**Decisión:** NO-GO venta comercial M20 y slots patrocinados hasta 1–5; excepción programática solo acta CEO + **G-ADS** + legal.

---

## Rodada 6 — Síntesis + correcciones documentales

### Síntesis CCO

1. **Un inventario comercial (DPT-16)** con superficies M6, M20, M28, M30/M29 — **sin programática por defecto**, especialmente **M20**.
2. **Vitrine M27** tras **M24** + doble opt-in; calidad y privacidad antes de ARPA.
3. **M28** es directorio B2B con disclaimers fuertes; nunca «recomendación» sin programa legal.
4. **M30** moderación conjunto + revenue share solo **Capa C**.
5. **Pricing** narrado en `gtm-es-co.md` Capas B/C; add-ons marketplace no sustituyen licencia núcleo.
6. **Reconciliación IDs:** borrador CTO que asignaba M27–M30 a «marketplace conjunto / dashboards» queda **obsoleto** para producto comercial; ver tabla en [modulo-ecossistema-marketplace.md](../../product/modulo-ecossistema-marketplace.md). Dashboards integrados permanecen **M14** + extensiones M21–M26.

### Correcciones aplicadas (este dispatch)

| Archivo | Cambio |
| --- | --- |
| `modulo-ecossistema-marketplace.md` | Hub + tabla IDs CCO + gates |
| `modulo-medios-indoor.md` | Prohibición programática M20 reforzada |
| `modulo-vitrine-profissionais.md` | Opt-in M24, pricing Capa B/C |
| `modulo-directorio-administradoras-licenciadas.md` | Disclaimers B2B |
| `modulo-plataforma-publicidad-ads.md` | M29 + DPT-16, sin ad server prod |
| `modulo-catalogo-parceiros-app.md` | M30 moderación + revenue share |
| `gtm-es-co.md` | § Capas B/C marketplace |
| `wireframes-texto-m27-m30-marketplace.md` | Flujos texto es-CO |
| `critico-consolidado.md` | Gates G-MARKETPLACE, G-ADS, G-MEDIA |

### Crítico (3 bullets)

- Reconciliar catálogo CTO (`gestiaph-cto`) en merge CEO o seguirán dos verdades en RFP.
- D11/D15 en [posicionamento-soma-competidores.md](../../product/posicionamento-soma-competidores.md) (worktree CCO); validar merge único en main.
- Sin piloto conjunto voluntario, toda la narrativa Capa C es hipótesis.

### Decisión

- **Congelar** semántica comercial M20, M27–M30 como en módulos producto de este worktree.
- CEO: merge + actualizar `catalogo-modulos.md` principal y blueprint con nota de mapeo DB-E.
- Piloto comercial marketplace: **Ola 5** documental (post E4), sin código hasta mandato CEO.

---

## Proposta CCO → Crítico → decisão final

**Proposta CCO (3 bullets ejecutivos):**

1. Monetizar PH como **B2B2C cerrado**: licencia administradora (Capa B) + vitrine/catálogo opt-in; ingresos compartidos y ads solo Capa C con gates.
2. **Diferenciar** con inventario first-party (M20 + app) **sin** programática RTB — moat **D11/D15** frente a redes abiertas.
3. **Unificar** campañas en DPT-16 con legal/marketing antes de cualquier «patrocinio» en M6.

**Crítico (3 bullets):**

- Riesgo #1: sobreprometer ingresos por pantallas a consejos ansiosos por cuota de administración.
- Riesgo #2: M28/M30 sin moderación humana = scams con marca GestiaPH en el medio.
- Riesgo #3: scope creep ads empuja integración ad tech antes de G-PAY y G-TENANT.

**Decisión programa:**

- **Aprobado** el marco Capa B/C y gates G-MARKETPLACE / G-ADS / G-MEDIA para documentación.
- **Bloqueado** implementación y venta de programática M20 y M29 self-serve hasta revisión legal y piloto.
- **Siguiente:** CEO merge; Legal ext. revisa disclaimers M28 y checklist patrocinio (extensión rodada 5 debate-legal).

---

*Documento interno debate comercial. Validar afirmaciones de publicidad y datos con asesor jurídico CO antes de copy público.*