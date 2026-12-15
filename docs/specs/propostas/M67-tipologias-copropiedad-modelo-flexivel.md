---
modulo: M67
estado: parcial
completude: 35
dono: ARQ
prioridade: P1
---

# M67 Tipologias de copropiedad, catálogo, gap analysis y modelo espacial configurable

> **Estado auditado (2026-12-12):** `parcial` · 35% · P1 · dono ARQ — [índice único de módulos](../../modulos/README.md). `space_node` (0037), `unit_kind` (0040/0107), `modules/spatial/`; spec diz spec-only; sem wizard/tela; código sem debate/`pronto`. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **Estado honesto:** código mergeado sem debate de 15 papéis/`pronto` (esteira invertida registrada); continua proposta até o debate. M62 = onboarding L0; alias removido.

Estado de preparação: `documentado` (rascunho). Não é `pronto`. Debate de 15 papéis pendente (seção 11).
Estado de evidência: `spec-only`.
Decisão de arquitectura associada: [ADR-030](../../architecture/adr/ADR-030-modelo-espacial-configuravel-copropiedad.md).
Estende: M1 (directorio y onboarding), M2 (acceso y roles), M7 (reservas), M8 (cartera), M13 (fiscal/NIIF), M3 (portería), M56 (parqueadero tarifado), M65 (LiveKit).
Propõe: config wizard de configuração espacial. **M62 é onboarding de cliente L0** (spec própria); o alias M62 deste wizard foi removido na reconciliação do catálogo (auditoria 2026-12) — wizard espacial é escopo da M67, pendurado no run de onboarding M62.

Gates:
- G-TENANT: `aberto`. Toda tabela nova leva `coproperty_id` e FORCE RLS. Teste cross-tenant obrigatório.
- G-LEGAL: `aberto`. Cada regra legal abaixo está marcada `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Sem asesor jurídico (decisão de 2026-12-10).
- G-DATA: `aberto`. Migração de `unit_type` atual para o novo modelo sem perda.
- G-COEF: `aberto`. Regra de soma de coeficientes e versionamento imutável (RN-3).
- G-UX: `aberto`. Wizard com shadcn dashboard-01, UI em español (Colombia), tema dark/light/system.
- G-DEBATE: `aberto`. Debate de 15 papéis (seção 11) não realizado.

Fontes do estado atual (verificadas em `main` `e54986d`):
- Schema: `apps/api/src/db/schema.ts` (tabela `coproperties` linha 91; `unit` linha 164 com `unit_type` restrito a `apartamento|local|parqueadero|deposito`, `floor` inteiro; `coefficient_version` 253; `coefficient_value` 277; `common_area` 574).
- Soma de coeficientes exata = 100 no publish, sem tolerância: `apps/api/src/modules/directorio/service.ts:373-376` (tolerância pendente, Q-2).
- Onboarding por CSV limitado aos 4 tipos: `apps/api/src/modules/directorio/onboarding.ts:18`.
- Migrações: última `0033_person_user_link.sql`. Próximo número livre se houver migração: verificar ao abrir PR.

---

## 1. Catálogo de tipologias

Convenção: jerarquia = nós do modelo espacial (ADR-030). `→` indica contenção. "Coef." = coeficiente de copropiedad.

| ID | Tipologia | Jerarquia típica | Tipos de unidad | Coeficientes | Áreas comunes | Gobierno | Módulos que mudam |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T1 | Edificio de una torre (residencial vertical) | copropiedad → piso → unidad | apartamento, local (raro), parqueadero, depósito | Ley 675: por área privada (art. 25–26) | Lobby, ascensores, cubierta, zonas sociales | Asamblea, consejo, administrador, revisor fiscal según tamaño | M3 portería de 1 acceso; M7 reservas simples |
| T2 | Multi-torre / conjunto residencial | copropiedad → torre/bloque → piso → unidad | apartamento, parqueadero, depósito | Por área privada, un solo set general (puede haber set por torre si el reglamento lo prevé) | Zonas comunes del conjunto y por torre | Igual que T1; consejo único | M3 multi-portería (varios accesos y vehicular); intercom M65 por torre; M56 por ingreso |
| T3 | Conjunto de casas (cerrado) | copropiedad → etapa/manzana → lote/casa | casa, lote (si es privado), parqueadero | Por área privada de cada casa/lote | Vías internas, redes, portería, zonas verdes | Asamblea y consejo; a veces rol de "mayordomo" | M3 con vehicular fuerte; M11 mantenimiento de vías y redes |
| T4 | Campestre / parcelaciones | copropiedad (o régimen UIC) → sector → parcela/casa | parcela, casa, lote | Por área de la parcela; a veces por área total de la unidad | Vías, portería, acueducto/PTAR, zonas de ocio, lagos | Puede no ser PH sino UIC (ver T13) | M12 IoT (agua, energía); M50 telecom; M65 intercom por acceso |
| T5 | Por etapas (phased) | copropiedad → etapa → torre/manzana → unidad | igual a T1/T2/T3 | Se recalcula cuando se adiciona etapa (adición al reglamento) | Compartidas entre etapas y propias de cada etapa | Asamblea por etapa cuando aplique; consejo único | M8 cartera por etapa; M13 cierre por etapa; coeficiente por versión |
| T6 | Uso mixto (residencial + comercial + oficinas) | copropiedad → sector (residencial/comercial/oficinas) → torre/piso → unidad | apartamento, local, oficina, parqueadero, depósito | Módulos de contribución por sector (art. 27 y 31) `[RESOLVIDO-PROVISÓRIO]` | Por sector y generales | Asambleas sectoriales cuando el reglamento lo prevea; consejo con representación por sector | M8 facturación separada por `unit_kind`; M7 excluye locales de ciertas zonas; M3 visitante "proveedor comercial"; M14 widgets por sector |
| T7 | Centro comercial / shopping | copropiedad → nivel/sector (tienda ancla, mall, parqueadero) → local | local, local ancla, oficina, parqueadero, bodega | Módulos de contribución por sector o por local; cuota de administración y fondo de promoción `[RESOLVIDO-PROVISÓRIO]` | Mall, parqueaderos, plazoletas, servicios | Asamblea, consejo comercial, comité de promoción | M56 tarifa obligatoria; M9 pagos a nombre del local; M13 NIIF; M29/M30 posibles ingresos (ads) |
| T8 | Oficinas / edificio corporativo | copropiedad → torre → piso → oficina | oficina, parqueadero, depósito | Por área privada o módulos | Lobby, ascensores, seguridad, plantas técnicas | Consejo de propietarios o arrendatario-mayor | M3 con visitantes corporativos; M26 seguros; M39 asistencia laboral no aplica a residentes |
| T9 | Parque industrial / logística | copropiedad → manzana/etapa → nave/bodega | bodega, nave, oficina, lote | Por área o por lote según reglamento | Vías de carga, vigilancia, redes, cerramiento | Asamblea y consejo; alto peso de industriales | M3 con control de carga y vehículos pesados; M50 energía/telecom; M11 mantenimiento de vías |
| T10 | Club con amenidades | copropiedad (o UIC) → amenidad (piscina, gimnasio, salón) → reserva | amenidad (como área común), no siempre unidad | No aplica a amenidades salvo que el club sea unidad propia | Todas las amenidades | Comité de club; puede ser entidad aparte | M7 reservas con cupo y tarifa; M9 pagos por uso |
| T11 | Federación de PH / sub-copropiedades | copropiedad madre → copropiedades hijas (cada una tenant independiente) | depende de cada hija | Coef. por hija y de la federación | Compartidas por la federación (vía, portería, lago) | Asamblea de federación + asamblea de cada hija | Requiere modelo de relación entre tenants (ver 3.4); sin filas compartidas |
| T12 | Solo parqueadero / depósitos | copropiedad → nivel → cupo/depósito | parqueadero, depósito | Por cupo o por área | Rampas, portería vehicular | Administración simple; a veces sin consejo | M56 tarifa por tiempo; M3 vehicular |
| T13 | Unidad inmobiliaria cerrada (UIC, no PH) | conjunto cerrado por contrato (no reglamento Ley 675 de PH) | casa, apartamento, lote | Cuotas por contrato, no coeficientes | Según contrato | Sin asamblea de PH; comité y administrador por contrato `[RESOLVIDO-PROVISÓRIO]` | Cartera bajo otra base legal; M22 jurídica; M25 convivencia |
| T14 | Turístico / hotelero en PH | copropiedad → torre → piso → unidad turística | apartamento turístico, habitación, local | Por área privada | Recepción, housekeeping, piscina | Asamblea y consejo, con reglas de uso de unidad | M7 reservas de alojamiento; M9 pagos; M25 convivencia; RNT y normas de alojamiento `[PENDENTE-VERIFICAÇÃO]` |

### 1.1 Notas legais (todas provisórias)

- **Coeficientes por área**: Ley 675/2001, arts. 25 a 26 (coeficientes de copropiedad y cálculo por área privada construida). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Fonte: texto oficial, Normograma Cancillería, https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_0675_2001.pdf
- **Uso mixto y comercial, módulos de contribución**: Ley 675/2001, arts. 27 y 31 (conforme extração do texto oficial em 2026-12-10, a numeração deve ser confirmada na revisão). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **Consejo (> 30 unidades, art. 53) y revisor fiscal (comercial y uso mixto, art. 56)**: decisión del CEO del 2026-12-10 sobre la base del texto oficial. Confirmar literalmente en el normograma antes de cerrar. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **Asamblea, consejo, administrador, revisor fiscal**: Ley 675/2001, asamblea (art. 37), administrador (art. 50 e seguintes), consejo e revisor fiscal (arts. 53 a 56, aprox.). Verificar limiares de obligatoriedad del consejo y del revisor fiscal por tamaño. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **Etapas**: a Ley 675 permite constitución por etapas; a adición al reglamento exige escritura y recálculo de coeficientes. Artículo exacto a confirmar. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **UIC (no PH)**: régimen de unidades inmobiliarias cerradas, distinto de la propiedad horizontal; artículos a confirmar. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **NIIF por grupo**: marco de Grupo 1, 2 y 3 (Decreto 2420/2015 y modificaciones) y decisión de grupo por copropiedad; a confirmar ante el CTCP y la DIAN. Hoy M13 (Q-8) está abierta. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **Datos personales**: Ley 1581/2012 para la gestión de personas en cualquier tipología (ya en M2/M3).
- **Cobranza**: Ley 2300/2023 (ver M54).

---

## 2. Análisis de brechas (gap analysis)

| # | Necesidad | Estado actual en `main` | Brecha | Severidad |
| --- | --- | --- | --- | --- |
| G1 | Jerarquía espacial (torre, bloque, manzana, etapa, piso) | Sólo `unit.floor` entero. No hay tabla de nodos | Falta árbol configurable | Alta |
| G2 | Tipos de unidad (casa, lote, oficina, local ancla, bodega, parcela, habitación) | `unit_type` con 4 valores y CHECK SQL | Falta catálogo extensible; `casa` no existe | Alta |
| G3 | Sets de coeficientes múltiples (general, por sector, por etapa, por módulo) | Un `coefficient_version` por copropiedad; sin set | Falta `coefficient_set` | Alta |
| G4 | Tolerancia y validación de suma por set | Suma exacta 100 en código; Q-2 abierta | Regla y tolerancia por set | Media |
| G5 | Sectores de gobierno (asamblea sectorial, representación por sector) | No existe | Falta `sector` y vínculo con asamblea y consejo | Alta (T6, T7) |
| G6 | Etapas | No existe | Falta nodo tipo etapa y versionado de coeficientes por etapa | Media |
| G7 | Federación / sub-copropiedades | No existe | Falta modelo de relación entre tenants, sin compartir filas | Media (T11) |
| G8 | Áreas comunes por nodo | `common_area` plano, sin nodo ni tipo de zona | Falta vínculo con nodo y tipo de zona | Media |
| G9 | Estacionamientos y depósitos como entidad | Sólo como `unit_type` | Falta cupo/slot para M56 y control de acceso | Media |
| G10 | Multi-portería y acceso por nodo (M3) | Visitor_log sin puerta ni nodo | Falta `gate` por nodo; intercom M65 por torre/acceso | Alta (T2, T6, T9) |
| G11 | Módulos activables por tipología y por sector | No existe configuración por copropiedad | Falta `coproperty_module_config` | Alta |
| G12 | Parámetros legales por copropiedad | `jurisdiction_rule` es global | Falta override por copropiedad, con fuente | Media |
| G13 | Wizard de configuración espacial (M67, sobre onboarding M62) | No existe wizard; M62 L0 tem spec própria | Construir, ver sección 4 | Alta |
| G14 | Régimen legal distinto (PH vs UIC) | No existe | Falta `legal_regime` en copropiedad | Alta (T13) |
| G15 | NIIF por grupo y facturación por sector (M13) | Sólo draft, Q-8 abierta | Falta grupo y segmentación | Media |
| G16 | Importación CSV de unidades | Sólo 4 tipos | Extender a nodos y tipos | Media |

Lo que ya sirve y se conserva: RLS por `coproperty_id`, `coefficient_version` con inmutabilidad (triggers de 0007), `unit_membership` con un copropietario activo, `common_area` con `approval_mode`, `event_store` para auditoría.

---

## 3. Modelo propuesto (resumen; detalle en ADR-030)

### 3.1 Árbol espacial

- Tabla `space_node` con `coproperty_id`, `parent_id`, `kind` (`copropiedad`, `etapa`, `agrupacion`, `torre`, `bloque`, `manzana`, `sector`, `piso`, `nivel`, `zona`), `code`, `name`, `sort`.
- Profundidad máxima 6. Ruta materializada (`ltree` o `path`) para consultas por subárbol.
- `unit.node_id` apunta al nodo que contiene la unidad (piso, lote, nivel).

### 3.2 Tipos y sectores

- Catálogo `unit_kind` (código estable, etiqueta en español, `domain` residencial/comercial/oficina/industrial/parqueadero/turístico), con valores semilla T1 a T14. El `unit_type` actual se mapea a `unit_kind` en migración.
- Tabla `sector` con `kind` (residencial, comercial, oficinas, industrial, club, parqueadero, general) y relación con nodos. Un sector puede tener su propio `coefficient_set` y su asamblea sectorial.

### 3.3 Sets de coeficientes

- `coefficient_set` (`coproperty_id`, `basis` = `area_privada` | `modulo_contribucion` | `manual`, `scope` = `general` | `sector` | `etapa`, `sector_id` o `etapa_id` opcional).
- `coefficient_version` pasa a colgar de un set. Mantiene inmutabilidad (RN-3).
- Regla de suma por set con tolerancia configurable por copropiedad. Default: exacta 100, hasta que Q-2 se cierre. `[PENDENTE-CEO]`.

### 3.4 Federación

- Cada copropiedad hija sigue siendo tenant independiente. La federación es una relación explícita `federation_link` entre dos tenants, con alcance de datos declarado (sólo lectura de agregados). Nunca se comparten filas bajo RLS. Esto mantiene el aislamiento inegociable.

### 3.5 Módulos por tipología y por sector

- `coproperty_module_config` (`coproperty_id`, `module_key`, `sector_id` opcional, `enabled`, `params` jsonb). Plantillas por tipología (T1 a T14) aplican defaults al onboarding.
- Los módulos por sector sólo se activan dentro de su sector. M56 y M3 usan `gate` y `node_id`.

### 3.6 Régimen legal

- `coproperty.legal_regime` = `ph_ley_675` | `uic` | `otro`, con `jurisdiction_rule` override por copropiedad y fuente citada. Por defecto `ph_ley_675`.

### 3.7 Config wizard (M67, sobre M62)

Pasos (cada uno guarda borrador; publicar es el último paso y congela la versión):

1. Tipo de copropiedad. Preguntas: ¿hay torres o bloques?, ¿casas o lotes?, ¿locales o oficinas?, ¿etapas?, ¿es PH por Ley 675 o UIC?, ¿tiene federación? Se propone una tipología y el usuario la confirma o cambia.
2. Jerarquía. Constructor de árbol con plantilla (arrastrar, o importar CSV).
3. Tipos de unidad y cantidades. Mapeo a `unit_kind`.
4. Coeficientes. Importar, o calcular por área privada. Muestra suma por set y por sector.
5. Sectores y gobierno. Quién representa a cada sector en el consejo y asamblea.
6. Módulos activos. Recomendados según tipología, con explicación.
7. Validación. Unidades huérfanas, suma de coeficientes, nodos sin unidades, sectores sin representante.
8. Publicar. Crea versiones inmutables y registra auditoría en `event_store`.

UI: shadcn dashboard-01, español (Colombia), dark/light/system, inspiración livekit.com para estilo de plataforma.

---

## 4. Riesgos

- Modelar demasiado pronto (sobreingeniería). Mitigación: slice 1 con T1, T2 y T3 sólo; T6 y T7 después de cerrar G5 y G10.
- Mezcla de reglas legales. Mitigación: `legal_regime` obligatorio y fuente en cada regla.
- Migración de `unit_type`. Mitigación: script idempotente con prueba de conteo antes y después (G-DATA).

## 5. Slices sugeridos (no comprometidos)

- S1: árbol de nodos, `unit_kind`, migración de `unit_type`, T1/T2/T3. Gate G-TENANT y G-DATA.
- S2: `coefficient_set` y sectores. Gate G-COEF.
- S3: wizard M67. Gate G-UX.
- S4: módulos por sector y multi-portería (M3, M65). Gate G-TENANT en MQTT y LiveKit.
- S5: federación, etapas avanzadas, UIC.

## 6. Decisiones (CEO, revocables por Julio)

| ID | Decisión | Estado |
| --- | --- | --- |
| D-M67-1 | Adoptar el catálogo T1 a T14 como vocabulario oficial de tipologías | aceptada, revocable |
| D-M67-2 | Árbol espacial con `space_node` y `unit.node_id` (ADR-030) | aceptada, revocable |
| D-M67-3 | Federación como relación entre tenants, sin filas compartidas | aceptada, revocable |
| D-M67-4 | Wizard es M67; M62 = onboarding L0 (alias removido, auditoria 2026-12) | aceptada |
| D-M67-5 | Suma de coeficientes exacta a 100%, con tolerancia de ±0.0001 por set (cierra Q-2) | decidida por CEO, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` (Ley 675), revocable |
| D-M67-6 | Consejo de administración obligatorio con más de 30 unidades, opcional en otro caso (Ley 675, art. 53) | decidida por CEO, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, revocable |
| D-M67-7 | Revisor fiscal obligatorio en PH comercial y de uso mixto (art. 56); opcional en residencial salvo decisión de la asamblea | decidida por CEO, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, revocable |

## 7. Qué no entra en este PR

- Migraciones y código. Este PR es sólo documental. El número de migración se elige al abrir el PR de S1.
- Cambios a M1 y M13. Se harán al aprobar el debate.

## 8. Debate (seção 11)

Pendente: 15 papéis. Sem debate, esta spec não pode virar `pronto`.

## 9. Referências

- [ADR-030](../../architecture/adr/ADR-030-modelo-espacial-configuravel-copropiedad.md)
- [M1 Directorio y onboarding](../modulos/M1-directorio.md)
- [Copropiedad mixta y centro comercial (GAP-16)](../../product/modulo-copropiedad-mixta-centro-comercial.md)
- [Modelo de departamentos y perfil cliente](../../product/modelo-departamentos-perfil-cliente.md)
- [ADR-028 LiveKit](../../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)
- Ley 675/2001: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_0675_2001.pdf

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | coeficiente justo p/ sua tipologia | ver coeficiente publicado e versão | — | próprio coeficiente | assembleia | cota por coeficiente Ley 675 (D20) | PQRS/assembleia |
| Admin_ph/administradora | configurar tipologia sem retrabalho | wizard espacial sobre onboarding M62, árvore space_node | soma de coeficientes exata no publish, versão imutável | conjunto/carteira | configurar/publicar | assinatura (M60) | via SAC/contrato |
| Consejo | modelo espacial legítimo | aprovar tipologia e sets de coeficientes | regra legal provisória marcada p/ asesor | modelo publicado | aprovar | — | impugnar coeficiente |
| Plataforma (GestiaPH) | um modelo p/ toda tipologia | — | migração sem perda (G-DATA); FORCE RLS; debate 15 papéis antes de pronto | métricas de tipologia | — | custo da operação | — |

### Aceite e testes numerados

US-M67-1 administradora configura tipologia e publica coeficientes. **Aceite:** publish só com soma exata; versão publicada imutável; módulo por tipologia/setor respeitado.

- T-M67-1 soma de coeficientes ≠100 bloqueia publish.
- T-M67-2 cross-tenant: space_node de um conjunto invisível a outro.
- T-M67-3 versão publicada não aceita edição (nova versão).
- T-M67-4 migração unit_type→modelo sem perda de unidade.
- T-M67-5 seed es-CO: tipologia mixta demo com coeficientes fechando 100.
