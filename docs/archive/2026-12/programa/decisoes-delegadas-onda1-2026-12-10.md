---
title: Decisões delegadas pelo CEO — onda 1
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Decisões delegadas pelo CEO — onda 1 (2026-12-10)

O CEO pediu: "decida por mim e responda todas as perguntas com base nas evidências e informações verificáveis". Este documento registra o que foi decidido **por delegação**, a evidência de cada decisão e o que ela **não** resolve. Complementa as [respostas do CEO](respostas-ceo-onda1-2026-12-10.md); onde o CEO já tinha respondido, a decisão abaixo só define a **forma de executar**, não reverte a resposta.

## Limites da delegação

- **Perguntas jurídicas não são respondidas como parecer.** O [padrão de spec](../../../specs/modulos/README.md) proíbe emitir parecer jurídico. Nelas, a decisão é o **padrão de produto mais seguro**, com a fonte primária quando foi possível lê-la; a **validade legal continua `[PENDENTE-ASESOR]`**.
- **Co-donos (CTO, CPO, CFO, revisor fiscal):** a evidência técnica ou contábil foi levantada pelo time e a decisão está registrada por delegação do CEO. **Recomenda-se a confirmação do co-dono, mas ela não bloqueia.**
- **Reversível:** toda decisão aqui vale até o CEO ou o co-dono dizer o contrário, e nenhuma altera código.
- O módulo continua `bloqueado`: registrar uma decisão não o torna `pronto`.

## O que foi verificado sobre a Ley 675 de 2001

Fonte: texto da norma na Alcaldía de Bogotá (`alcaldiabogota.gov.co/sisjur`), lido por agente até o **art. 62 em texto literal**; os arts. 63 a 87 só por resumo, e os decretos reglamentarios não foram abertos. A `secretariasenado.gov.co` recusou a conexão e a `funcionpublica.gov.co` falhou na verificação de certificado.

- Art. 3 define coeficientes como índices de "participación porcentual" nos bens comuns. Art. 25: todo regulamento deve indicá-los. Art. 26: calculam-se "con base en el área privada construida" de cada bem, em relação à área privada total. Art. 28: a assembleia pode autorizar reformas com o voto de ao menos 70%, nos casos que a lei enumera (erro aritmético, novos bens privados, extinção parcial, mudança de destinação).
- **Não encontrei** no texto lido: regra de que a soma deve ser exatamente 100%, regra de casas decimais, nem regra sobre unidade com coeficiente zero.
- Consequência verificável: a regra atual do código (rejeitar soma diferente de exatamente 100, sem tolerância; commit `d364f4e`, marcada "provisional") **não tem base no texto lido**. É uma escolha de engenharia.

## Decisões

| # | Decisão | Resposta delegada | Evidência | O que não resolve |
| --- | --- | --- | --- | --- |
| 1 | **M2 D-2** MFA | Entra no M2, com o plugin `two-factor` do Better Auth (TOTP e códigos de backup). **Obrigatório para os papéis de plataforma**; opcional e incentivado para papéis de tenant, a reavaliar com dados de uso | O pacote `better-auth` 1.7.30 instalado já traz `two-factor`; `auth.ts` usa só e-mail e senha com verificação obrigatória, sem plugins. Os papéis L0 chegam a dados de tenant por sessão de suporte ([dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §2, "Regla crítica") | Política de recuperação, texto es-CO e testes. Confirmação do CTO recomendada |
| 2 | **M2 D-7** SSO | Entra no M2 em **duas fatias**: (1) OIDC com o plugin `generic-oauth`, já instalado; (2) SAML só quando houver cliente que o exija, o que pede o pacote `@better-auth/sso`, hoje **não instalado** | `@better-auth` instalado traz só core e adaptadores. Política do projeto ([AGENTS.md](../../../../AGENTS.md)): dependência nova exige linha em [stack-catalog.md](../../../engineering/stack-catalog.md) e doc oficial antes do uso | Escolha de provedores de identidade e requisitos de cada cliente |
| 3 | **M2 D-4** papéis de plataforma | Adotar a **matriz de cinco papéis** de [dashboard-plataforma-saas.md](dashboard-plataforma-saas.md) §2: `superadmin`, `platform_operator`, `platform_support`, `platform_finance`, `platform_compliance`. **Mantém `platform_operator`** | É a única fonte com permissões por papel. `platform_operator` está em `roles.ts` e na constraint `memberships_roles_check` (`schema.ts:136`); removê-lo exige migration. O suporte continua só por sessão explícita (`POST /v1/platform/support-sessions`, já implementada) | **Interpretação:** sua resposta citou `superadmin` mais os três, sem o `platform_operator`; a evidência manda mantê-lo. A matriz de permissões do dono ainda é pendente ([decisoes-do-dono](decisoes-do-dono-2026-12-09.md)); a tabela §2 é provisória. Confirmação do CPO recomendada |
| 4 | **M7 D-1** cobro de reserva | Entra na cartera **como tipo de cargo próprio** (`depósito`/`multa de reserva`), distinto da cuota de administración, **desligado por padrão em cada copropriedade**, sem tratamento fiscal automático | A spec do M7 registra o risco de confundir com a cuota (C-1). O M8 (cartera) **não menciona reserva** em nenhum ponto, então o tipo de cargo precisa ser criado lá | Regra de cobro, conta contábil e tratamento fiscal: contador e CFO. G-PAY e G-FISC seguem abertos |
| 5 | **M7 D-8** app nativo, marketplace, calendários | Entram no sistema **como módulos que já existem**, não dentro do corpo do M7: app nativo → [módulo de apps móveis](../../../product/modulo-apps-moviles-nativas.md); marketplace → M27 a M30; calendário externo → M38 (Google Workspace, inclui Calendar). O M7 expõe API e eventos de reserva para eles | O catálogo ([catalogo-modulos.md](catalogo-modulos.md)) já atribui cada frente a um módulo; M38 lista "Gmail, Calendar, Drive" | **Interpretação:** se a sua resposta era implementar as três dentro do M7, isso duplicaria módulos existentes e adiaria o `pronto` do M7. Diga se quer o contrário |
| 6 | **M43 D-7** login de proveedor | Entra, como **identidade separada**: o proveedor **não** é membro de copropriedade. Conta global (Better Auth, e-mail verificado) com permissão por proposta; o acesso por token continua sendo a primeira entrada | As constraints `memberships_roles_check` e `membership_invitation_roles_check` listam papéis de membro e **não têm papel de proveedor**; reaproveitar `memberships` o misturaria com o RBAC do consejo. E-mail verificado já é obrigatório | Dados pessoais do proveedor (Ley 1581): retenção e base legal são do asesor. Ciclo de vida da conta |
| 7 | **M44 D-7** documentos fiscais | O M44 **acompanha e aciona**, não emite: cada obrigação fiscal mostra vencimento, responsável, estado e evidência, e o botão de ação chama o **M13**, que é o único que emite | M13 já define `FiscalDocumentProvider` (emitir, anular, consultar) e a numeração por NIT; duplicar isso no M44 criaria duas fontes | **Interpretação:** sua resposta foi "entram no M44". Se queria o motor de emissão no M44, ele duplicaria o M13. Revisor fiscal e G-FISC (aberto) |
| 8 | **M1 D-5** novo nome do M1 | **"Unidades y personas"** | O schema já usa as tabelas `unit` e `person`; o glossário es-CO usa "Unidad"; o nome descreve o que o módulo guarda e deixa "Directorio" para o M28 | É um nome descritivo, não de marca. Qualquer nome pode substituí-lo |
| 9 | **M1 D-2** gate do coeficiente | Ligar o coeficiente ao **G-LEGAL-ASM** (asambleas), não ao G-LEGAL-OPS | A spec diz que o G-LEGAL-OPS não cobre coeficientes nem quórum. O G-LEGAL-ASM existe no registro como `abierto`, e o art. 28 da lei liga alteração de coeficiente à votação em assembleia | É uma atribuição de gate, não uma conclusão jurídica. O asesor pode redirecioná-la |
| 10 | **M1 D-3** tolerância e coeficiente zero | **Tolerância parametrizável por copropriedade, padrão 0 (exato)**, o que preserva o comportamento atual. **Coeficiente zero é rejeitado** até o asesor orientar | O texto lido não impõe soma exata nem casas decimais, e não trata coeficiente zero. Manter o comportamento atual é o menos arriscado sem fonte | A regra de arredondamento e o caso do coeficiente zero seguem **`[PENDENTE-ASESOR]`** |
| 11 | **M44 D-3** lembretes | **Lista configurável de dias por tipo de obrigação; padrão: um aviso 7 dias antes** | O padrão de 7 dias já existe no M34 (RN-8, T-7). Não achei prazo legal mínimo de aviso | É um padrão do sistema, **não uma exigência legal verificada**. Prazos próprios de SST, DIAN, seguro, ascensor e legal: asesor |
| 12 | **M44 D-6** prazos legais | O sistema **só registra a data informada pela administração e não calcula prazo legal**, e mostra o aviso de que não substitui assessoria | É o comportamento atual (RN-4); a spec registra que calcular errado induziria descumprimento (C-1) | O texto exato do aviso é de produto e deve passar pelo asesor |
| 13 | **M43 D-3** abertura de propostas | Regra de produto: **dois papéis distintos do consejo** (presidente e secretario) | Já respondida pelo CEO; consistente com os papéis de [roles.ts](../../../../apps/api/src/auth/roles.ts) | **A validade legal e o que consta em ata seguem com o asesor** |

## O que não foi possível decidir

| Item | Motivo |
| --- | --- |
| Judge (JEV 1.13-free) | Depende da Console API key do OpenCode, que não foi fornecida. As decisões acima se apoiam em evidência do repositório e da lei, não em parecer de modelo |
| "Code mode" | Não identifiquei o que seria; o `claude --help` não lista nenhum modo com esse nome |
| Validade jurídica (itens 9 a 13) | Fora do que um agente pode emitir; vai ao [questionário do asesor](questionario-asesor-onda1-2026-12-10.md) |
| Release | Nenhuma PR de release está aberta; a última é a v0.3.0 |
| `DesktopLoginPage.tsx` | Deixado como está, sem commit. É do M40 (cliente de escritório, `bloqueado`) e está incompleto: usa `esCO.desktopLogin` e `oneTimeToken`, que não existem (`auth.ts` não configura plugins) |
| PR #45 (site de marketing, draft) | Não pertence a esta frente |
