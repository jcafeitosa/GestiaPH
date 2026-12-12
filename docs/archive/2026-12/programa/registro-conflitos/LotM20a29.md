# Registro de conflitos — Lote M20–M29

Regra aplicada: `docs/programa/decisoes-do-dono-2026-12-09.md` (D-O1 a D-O4). Arquivos reais: `M27-vitrine.md`, `M28-directorio-administradoras.md`, `M29-ads.md` (os nomes `M27-marketplace.md`, `M28-publicidad-patrocinios.md` e `M29-publicidad-ads.md` não existem).

Abreviações: `crit` = `docs/programa/critico-consolidado.md`; `cat` = `docs/programa/catalogo-modulos.md`; `ca` = `cluster-juridico-privacidade.md`.

| ID | Arquivo:linha | Fontes em conflito | Regra D-O3 aplicada | Resolução | Status |
| --- | --- | --- | --- | --- | --- |
| M20-01 | M20-medios-indoor.md:38 | G-MEDIA owner: crit:42 (CCO+Legal+CPO) × crit:95 (CCO+Integrações) × crit:118 (Legal+CPO) | Nenhuma regra cobre owner de gate | Estado `abierto` mantido; owner segue em D-1 | pendente-CEO |
| M20-02 | M20-medios-indoor.md:39, :259 | G-ADS owner: crit:68 (Legal+CMO+CPO) × crit:94 (CCO+CMO+Legal). Mesmo conflito de M29-05 | Nenhuma regra cobre owner | Estado `abierto`; owner em D-2 | pendente-CEO |
| M20-03 | M20-medios-indoor.md:40–42, :261 | G-LEGAL-MKT (crit:27 `en progreso` × :82 `abierto`); G-HW-OEM (crit:34 × :89); G-TENANT (crit:25 × :80) | D-O3(2): sem dossiê datado vale `abierto` | `abierto` nas três linhas; D-3 resolvido | resolvido |
| M20-04 | M20-medios-indoor.md:264 (D-6) | Prefixo MQTT tenant: M12 `gestiaph/{coproperty_id}/indoor/...` × produto `…/indoor/{player_id}/health`. ADR-004 `accepted` exige ACL por `coproperty_id` (não fixa prefixo) | D-O3(1) não resolve prefixo; produto não supera ADR sobre topic | Mantido pendente; recomendação: prefixo M12 (G-TENANT) | pendente-CEO |
| M20-05 | M20-medios-indoor.md:5, :188, :308, :270 (D-12) | Brasil como escopo futuro | D-O1 | "fora do sistema (D-O1)"; D-12 `aceita` | resolvido |
| M21-01 | M21-seguridad-conjunto.md:32 | G-TENANT: crit:25, :80 `en progreso` (sem dossiê) | D-O3(2) | `abierto` | resolvido |
| M21-02 | M21-seguridad-conjunto.md:34 | G-LEGAL-MKT: crit:27 `en progreso` × :82, :110 `abierto` | D-O3(2) | `abierto` | resolvido |
| M21-03 | M21-seguridad-conjunto.md:35 | G-HW-OEM: crit:34 `en progreso` × :89 `abierto`; `judge-avaliacao-decisoes.md:133` (datado) mantém aberto até acta lab H1 | D-O3(2) (dossiê datado prevalece) | `abierto` | resolvido |
| M21-04 | M21-seguridad-conjunto.md:99, :297 | RN-14 guarda BR: D-J3 (pendente) × D-O1 | D-O3(1) decisão do dono | Guarda de país mantida; referência D-O1 | resolvido |
| M21-05 | M21-seguridad-conjunto.md:5, :346 (D-20), :393 | Brasil como escopo | D-O1 | "fora do sistema (D-O1)"; D-20 reescrito | resolvido |
| M21-06 | M21-seguridad-conjunto.md:327 (D-1) | Colisão ID M21: cat:58 (seguridad) × Wompi (cat:270) | D-O3(4): cat é fonte de IDs | M21 = seguridad; Wompi → INT-* | resolvido |
| M21-07 | M21-seguridad-conjunto.md:328 (D-2) | Colisão ID M22: cat:59 (gestión jurídica) × pasarela (cat:271) × "M22" bitácora de produto L15 | D-O3(4) | M22 = gestión jurídica; pasarela → INT-*; bitácora → M21 | resolvido |
| M21-08 | M21-seguridad-conjunto.md:330 (D-4) | Taxonomia `kind`: produto e debate CSO têm 7 tipos; código tem 4 | D-O4: código não é corrigido por edição; spec fixa comportamento | Item de gate com dono (CSO+CEO); spec mantém `pendente CEO` | defeito-código |
| M21-09 | M21-seguridad-conjunto.md:331 (D-5) | Fase: cat:58 "P1 slice" × produto L217 "E5 ext." × produto L96–100 "E1/E2" × crit:48 "Slice E2" | Catálogo só fixa IDs (D-O3(4)); produto > debate; sem dossiê | Não decidido | pendente-CEO |
| M21-10 | M21-seguridad-conjunto.md:329 (D-3) | Papéis `vigilancia`, `supervisor_seguridad`, `coordinador_seguridad` ausentes de `roles.ts` | D-O4 | Item de gate (CSO+CEO) | defeito-código |
| M22-01 | M22-gestion-juridica.md:40, :235 (D-4) | G-LEGAL-COBRANZA: crit:44 `en progreso` × ca:27 `abierto`; G-LEGAL-MKT | D-O3(2) | `abierto` | resolvido |
| M22-02 | M22-gestion-juridica.md:43 | G-TENANT: crit:25 `en progreso` (sem dossiê); crit:327 `abierto` | D-O3(2) | `abierto` | resolvido |
| M22-03 | M22-gestion-juridica.md:233 (D-2) | ID M22: cat:59 × pasarela (cat:271) × "Bitácora operativa" (debate-cso:15) | D-O3(4) | M22 = gestión jurídica; pasarela → INT-*; bitácora → M21 | resolvido |
| M22-04 | M22-gestion-juridica.md:160, :163, :198 (T-7) | Guarda BR: D-J3 × D-O1 | D-O3(1) | D-O1 | resolvido |
| M22-05 | M22-gestion-juridica.md:232 (D-1) | Épica M22: cat:59,:109 `E6 ext.` × spec anterior `E5 ext.` | Catálogo fixa IDs, não fase | Não decidido | pendente-CEO |
| M22-06 | M22-gestion-juridica.md:237 (D-6) | Roles `legal_ops_l1`, `legal_external`, `consejo` ausentes de `roles.ts` | D-O4 | Item de gate (CTO+CEO) | defeito-código |
| M22-07 | M22-gestion-juridica.md:238 (D-7) | Termo `radicado` (M22) colide com status de incidente (M21) | Sem regra de precedência | Não decidido | pendente-CSO |
| M22-08 | M22-gestion-juridica.md:236 (D-5), :243 (D-12) | Itens sem fonte citada (D-5) ou proposta (D-12) | Sem fonte | Marcados `[INFERÊNCIA]` | pendente-CEO |
| M22-09 | M22-gestion-juridica.md:225, :239 (D-8), :242 (D-11) | Ventanas 90/60/30 e retenção: requerem asesor | Conflito jurídico → D-O3(5) | `[PENDENTE-ASESOR]` existente | pendente-asesor |
| M23-01 | M23-patrimonio.md:3, :38, :40 | G-TENANT `en progreso` (sem dossiê); G-FISC `en progreso` | D-O3(2) | `abierto` | resolvido |
| M23-02 | M23-patrimonio.md:261 (D-1), :262 (D-2) | ID M23: acta G0-1 §2 × `module_id: M15` (produto :129) × cat:253 "Aliado PT DIAN" (colisão com INT-*) | D-O3(4); acta G0-1 é ADR-like accepted | M23 canônico; integração → INT-* | resolvido |
| M23-03 | M23-patrimonio.md:261 (produto :129, debate-coo:103) | `module_id` do produto ainda M15 | D-O4 (defeito de produto, não de spec) | Alinhamento de produto como item de gate | defeito-código |
| M23-04 | M23-patrimonio.md:13 × :73 (D-8) | Estado "En mantenimiento" (produto) × "En reparación" (variante) | Produto × produto; sem dossiê | Não decidido | pendente-CEO (+COO) |
| M23-05 | M23-patrimonio.md:56, :242 (D-9) | Role `maintenance_lead` planejado e ausente de `roles.ts` | D-O4 | Item de gate (CTO) | defeito-código |
| M24-01 | M24-proveedores.md:4, :32, :33, :34 | G-TENANT, G-FISC, G-PAY: `en progreso` sem dossiê | D-O3(2) | `abierto` | resolvido |
| M24-02 | M24-proveedores.md:201 | Brasil como escopo | D-O1 | "fora do sistema (D-O1)" | resolvido |
| M24-03 | M24-proveedores.md:290 (Q-5) | WhatsApp: cat:273 × cita antiga cat:254 | D-O3(4) | WhatsApp → INT-WA | resolvido |
| M24-04 | M24-proveedores.md:291 (Q-6) | G-TENANT (cf. M24-01) | D-O3(2) | `abierto` | resolvido |
| M24-05 | M24-proveedores.md:258 (D-1) | Alias "M24 → M16" em debate-coo l.13, l.120; frontmatter de produto `module_id: M16` | D-O3(4) | M24 canônico (acta G0-1 §2); correção de produto/debate como item de gate | resolvido (produto: defeito-código) |
| M24-06 | M24-proveedores.md (D-3) | Role `purchasing` ausente de `roles.ts` | D-O4 | Item de gate | defeito-código |
| M25-01 | M25-convivencia.md:2, :31 | G-TENANT (`en progreso` sem dossiê) | D-O3(2) | `abierto` | resolvido |
| M25-02 | M25-convivencia.md:32, :216 (D-3) | G-LEGAL-PQRS: `en progreso` sem dossiê; dono ausente | D-O3(2) para estado | `abierto`; dono não definido | pendente-CEO (dono) |
| M25-03 | M25-convivencia.md:3 | Brasil como escopo | D-O1 | "fora do sistema (D-O1)" | resolvido |
| M25-04 | M25-convivencia.md:214 (D-1) | Edge: cat:274 × referência antiga; M21 usa INT-M25 | D-O3(4) | Edge → INT-M25 | resolvido |
| M25-05 | M25-convivencia.md:215 (D-2) | Multa: consejo "aprueba" × "ratifica + acta de asamblea" | D-O3(5): conflito jurídico → regra mais restritiva | Ratificação + acta de asamblea para multa; `[PENDENTE-ASESOR]` Q-2; sem parecer | pendente-asesor |
| M25-06 | M25-convivencia.md (D-4) | Papéis `presidente_comite_convivencia`, `miembro_comite_convivencia`, `consejo`, `legal_ops_l1` ausentes de `roles.ts` | D-O4 | Item de gate | defeito-código |
| M26-01 | M26-seguros.md:35 | G-TENANT: crit:25, :80 `en progreso` × crit:327 `abierto` | D-O3(2) | `abierto` | resolvido |
| M26-02 | M26-seguros.md:34 (D-5) | G-LEGAL-OPS: produto `modulo-seguros-riesgos.md:47` cita o gate × crit:43 "GA M22, M25" (sem M26) | Nenhuma regra de escopo de gate | Estado `abierto` (concordam); escopo não decidido | pendente-CEO |
| M26-03 | M26-seguros.md:53, :57, §6 `POST /v1/policies/:id/renewals`, :209 (D-3) | Aprovar renovação: consejo por acta (produto :22, :34) × director/admin_ph | Sem dossiê; decisão do dono | Não decidido | pendente-CEO |
| M26-04 | M26-seguros.md:22, :207 (D-1) | Tarefa M11 "cotizar renovación" × fora de escopo "cotización" (produto :34) | Sem regra | Não decidido | pendente-CEO |
| M26-05 | cat:275 (MQTT) | Colisão de ID MQTT M26 | D-O3(4) | Broker → INT-M26 (já usado em M21:234) | resolvido |
| M27-01 | M27-vitrine.md:285 (D-1) | "Marketplace conjunto" (cat:299) × M27 Vitrine (cat:64) | D-O3(4) | M27 = Vitrine; "Marketplace conjunto" perde ID; novo ID a definir no catálogo (proposta M27-01) | resolvido (catálogo: Main) |
| M27-02 | M27-vitrine.md:43, :44, :293 (D-9) | G-TENANT, G-LEGAL-MKT: `en progreso` sem dossiê | D-O3(2) | `abierto` | resolvido |
| M27-03 | M27-vitrine.md:42 (G-MARKETPLACE) | Escopo GA: crit:67, :120 "GA M27–M28" × crit:93 "GA comercial M27 + M30" | Nenhuma regra de escopo | Provisório: mais restritivo (GA M27–M28) | pendente-CEO |
| M27-04 | M27-vitrine.md:287 (D-3), :294 (D-10), :295 (D-11), :296 (D-12) | Itens de produto/debate sem conflito de fonte | — | Mantidos pendentes; sem mudança | pendente-CEO |
| M28-01 | M28-directorio-administradoras.md:12, :300 | "Ofertas y cupones" (cat:300) perde ID para M28 Directorio | D-O3(4) | Novo ID a definir (proposta M28-01); M28 = Administradoras (cat:65) | resolvido (catálogo: Main) |
| M28-02 | M28-directorio-administradoras.md:38–40, :48, :50 | G-LEGAL-MKT, G-TENANT: `en progreso` sem dossiê | D-O3(2) | `abierto` | resolvido |
| M28-03 | M28-directorio-administradoras.md:266 (D-1) | ID M28: cat:65 × cat:300 "Ofertas" | D-O3(4) | M28 = Administradoras | resolvido |
| M28-04 | M28-directorio-administradoras.md:268 (D-3) | Patrocínio pago: produto M28 Capa C (produto l.130, l.134) × produto M29 (l.78, l.102); debate-cco:107 (Capa B) cede a produto (D-O3(3)) | Produto × produto sem regra | Não decidido | pendente-CEO |
| M28-05 | M28-directorio-administradoras.md:274 (D-9), :50 | G-MARKETPLACE escopo (cf. M27-03) | Igual a M27-03 | Provisório GA M27–M28 | pendente-CEO |
| M28-06 | M28-directorio-administradoras.md:275 (D-10), :303 | M31 "Cambio de administradora": canônico M31 (cat:68); cat:303 "Transferencias y conciliación" perde ID | D-O3(4) | M31 canônico; duplicado registrado | resolvido |
| M28-07 | M28-directorio-administradoras.md:299 (Q-6) | G-TENANT (`en progreso` sem dossiê) | D-O3(2) | `abierto` | resolvido |
| M28-08 | M28-directorio-administradoras.md:5, :203, :213 | Brasil | D-O1 | "fora do sistema (D-O1)" | resolvido |
| M28-09 | M28-directorio-administradoras.md (D-12) | Debate-cco R1 "Prohibido" (`debate-cco:29`) × R3 Capa B (`:107`) | D-O3(3): debate é rascunho; sem produto que decida | Não decidido | pendente-CEO |
| M29-01 | M29-ads.md:33 | G-LEGAL-MKT ampliado: crit:104 × debate-legal:214 (rascunho) | D-O3(2)+(3) | `abierto`; prerrequisito mantido | resolvido |
| M29-02 | M29-ads.md:35 | G-TENANT (`en progreso` sem dossiê) | D-O3(2) | `abierto` | resolvido |
| M29-03 | M29-ads.md:320 (D-3) | Limite jurídico da ampliação G-LEGAL-MKT (M29-01) | D-O3(5) | Mais restritivo; `[PENDENTE-ASESOR]` Q-1 (a); sem parecer | pendente-asesor |
| M29-04 | M29-ads.md:321 (D-4) | Ola: produto `ecossistema:41` "Ola 5+" × debate `:285` "Ola 5" | D-O3(3) | Produto: Ola 5+ | resolvido |
| M29-05 | M29-ads.md (D-1) | G-ADS owner: crit:68, :121 (Legal+CMO+CPO) × crit:94 (CCO+CMO+Legal). Mesmo de M20-02 | Nenhuma regra cobre owner | Não decidido | pendente-CEO |
| M29-06 | M29-ads.md (D-2) | G-ADS escopo: crit:68, :121 "M29–M30" × crit:94 "M29; patrocinio M6/M28/M30" | Nenhuma regra de escopo | Não decidido | pendente-CEO |
| M29-07 | M29-ads.md:5 | Brasil | D-O1 | "fora do sistema (D-O1)" | resolvido |
| M29-08 | cat:301 | "Dashboard Director" (cat:301) perde ID para M29 | D-O3(4) | Novo ID a definir (Main) | resolvido (catálogo: Main) |

## Para Main (fora do lote)

- Catálogo `docs/programa/catalogo-modulos.md`: duplicatas em `:280–288` (M15 Patrimonio duplica citofonia; M16 Proveedores duplica M24; M17 duplica encuestas). `:299` "Marketplace conjunto", `:300` "Ofertas y cupones", `:301` "Dashboard Director", `:302` "Dashboard Admin" (M30), `:303` "Transferencias y conciliación" (M31) precisam de novos IDs ou renomeação. Integrações: Wompi `:270`, Pasarela `:271`, WhatsApp `:273`, Edge `:274`, MQTT `:275` → INT-*.
- Produto `modulo-patrimonio-activos.md:129` (`module_id: M15`) e `modulo-proveedores-contratos.md` (`module_id: M16`): corrigir (D-O4, item de gate).
- Filenames do assignment (`M27-marketplace.md`, `M28-publicidad-patrocinios.md`, `M29-publicidad-ads.md`) não existem; lote usou `M27-vitrine.md`, `M28-directorio-administradoras.md`, `M29-ads.md`.
- Owners e escopos de G-ADS (M29-05/06), G-MEDIA (M20-01), G-MARKETPLACE (M27-03) e G-LEGAL-OPS (M26-02): nenhuma regra D-O3 cobre.
- Papéis ausentes de `roles.ts` (D-O4): `legal_ops_l1`, `legal_external`, `consejo`, `miembro_comite_convivencia`, `presidente_comite_convivencia`, `maintenance_lead`, `purchasing`, `vigilancia`, `supervisor_seguridad`, `coordinador_seguridad`, `professional`.
