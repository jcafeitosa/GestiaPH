---
title: Questionário do CEO — decisões da onda 1
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Questionário do CEO — decisões da onda 1

**Propósito:** destravar os módulos M43, M2, M44, M1 e M7 (onda 1 do [plano de retomada](plano-retomada-2026-12-10.md)). São 20 decisões suas, em 19 perguntas, porque a D-1 do M1 e a D-1 do M2 são a mesma.

**De:** time de engenharia (agentes). **Para:** CEO. **Como suas respostas serão usadas:** cada resposta é registrada na spec do módulo como decisão `aceita`, com data e dono, e a decisão sai da [fila de decisões](fila-decisoes-2026-12-10.md). Nada é registrado sem a sua resposta.

## Contexto

Nenhum dos 52 módulos está `pronto`, e só módulo `pronto` entra em desenvolvimento por agentes ([regra](../../../specs/modulos/README.md)). Estes 5 módulos já têm código e poucas decisões pendentes, então são o caminho mais curto. A onda 1 tem 24 decisões: 20 são suas e 4 são só do asesor jurídico. Cinco decisões têm o asesor como dono ou co-dono e estão em [outro questionário](questionario-asesor-onda1-2026-12-10.md); uma delas (M43 D-3) também tem uma parte sua, na pergunta 18. Para cada pergunta, as opções vêm da spec do módulo; o que o código faz hoje está indicado quando é relevante.

## Como responder

Sem prazo definido. Estimativa: 30 a 40 minutos. Escreva a letra da opção (ou a sua resposta) sob o `>`. **"Não sei" e "preciso de mais informação" são respostas úteis**: nesse caso diga o que falta. Perguntas marcadas com **(+CFO)**, **(+CPO)**, **(+CTO)** ou **(+revisor fiscal)** também dependem dessa pessoa; sua resposta vale como a posição do CEO.

## 1. Estado do G-TENANT

### 1. Qual é o estado canônico do G-TENANT? (M1 D-1 e M2 D-1)

Evidência completa, item a item, em [pedido-reavaliacao-g-tenant-2026-12-10.md](pedido-reavaliacao-g-tenant-2026-12-10.md).

- **A.** Manter `abierto` (estado de hoje).
- **B.** `en progreso` (proposta do CTO; a evidência atual a sustenta).
- **C.** `cumplido` (exigiria fechar os itens 2, 4 e 5 do pedido, ou redefinir o critério, por exemplo tirando Redis).

>

## 2. Quem pode fazer o quê (papéis e acesso)

### 2. Quais papéis de plataforma existem? (M2 D-4) **(+CPO)**

Hoje o código tem `platform_operator` (`apps/api/src/auth/roles.ts:6`); alguns documentos citam `superadmin`; outros, `platform_support`, `platform_finance` e `platform_compliance`. Uma decisão anterior sua inclinou-se por separar `support`, `finance` e `compliance` (`decisoes-do-dono-2026-12-09.md:54`), com a matriz de permissões ainda pendente.

- **A.** Um papel só: `platform_operator`.
- **B.** Três papéis separados: `support`, `finance`, `compliance`.
- **C.** `superadmin` mais os três.
- **D.** Outra combinação.

>

### 3. A autenticação em dois fatores (MFA/2FA) entra no M2? (M2 D-2) **(+CTO)**

Hoje não existe. O M8 (cartera) cita uma migration de 2FA que não existe. Uma análise anterior colocou 2FA como backlog depois da E1.

- **A.** Entra no M2.
- **B.** Fica fora do M2 e vira backlog posterior.

>

### 4. O SSO corporativo (SAML/OIDC) para administradoras e consejos fica dentro ou fora do M2? (M2 D-7)

Nenhuma fonte do programa pede SSO; a spec o trata como corte explícito.

- **A.** Fora do M2.
- **B.** Dentro do M2.

>

### 5. Quem pode fechar uma obrigação no calendário? (M44 D-1)

A tabela `obligation` já tem o campo `council_signature_required` (obrigação que exige assinatura do consejo).

- **A.** Só o `admin_ph`.
- **B.** O `admin_ph`, e o consejo quando a obrigação exige assinatura.

>

### 6. A leitura do calendário aceita filtro por período e inclui o papel `director`? (M44 D-4)

A spec propõe filtro `from`/`to` e a inclusão do `director` entre os papéis que leem. O endpoint atual não tem o filtro.

- **A.** Sim, os dois.
- **B.** Só o filtro por período.
- **C.** Só o papel `director`.
- **D.** Nenhum dos dois.

>

### 7. O login de proveedor e o portal autenticado ficam fora do módulo M43? (M43 D-7)

Pela spec, o portal do proveedor entra só com token e sobre cerrado.

- **A.** Confirmo: ficam fora do M43.
- **B.** Entram no M43.

>

## 3. Diretório (M1)

### 8. A vigência por data dos coeficientes entra agora ou depois? (M1 D-4)

O código já tem versões de coeficiente com publicação imutável (tabela `coefficient_version`, commit `fa2b7ab`). A dúvida é só se a vigência por data entra na primeira entrega (E0) ou numa etapa posterior.

- **A.** Entra agora (E0).
- **B.** Fica para depois.

>

### 9. O produto "Directorio" do M1 e o módulo M28 têm o mesmo nome. Qual nome muda? (M1 D-5)

M1 é o diretório de unidades e pessoas de uma copropriedade; M28 é o diretório de administradoras licenciadas.

- **A.** Renomear o M1.
- **B.** Renomear o M28.
- **C.** Manter os dois nomes, diferenciando só na interface.

>

### 10. Quem pode exportar o diretório e com qual auditoria? (M1 D-6)

O diretório contém dados pessoais de residentes (Ley 1581). A pergunta é do lado de produto; o limite legal é do asesor.

- **A.** Só o administrador da copropriedade, com registro em log de auditoria.
- **B.** Administrador e consejo, com registro em log.
- **C.** Outra regra (descreva).

>

## 4. Reservas (M7)

### 11. Depósito ou multa de reserva entra na cartera (M8)? (M7 D-1) **(+CFO)**

Risco apontado na spec: misturar cobro de reserva com a cuota de administración confunde a contabilidade. Nenhuma das fontes define a regra de cobro.

- **A.** Entra na cartera como cargo, com regra de cobro a definir com o CFO.
- **B.** Fica fora; só uma marca manual na reserva.

>

### 12. Existe limite de reservas ativas por unidade? (M7 D-2)

A spec cita "2 reservas ativas por unidade" como sugestão, sem fonte legal.

- **A.** Fixo em 2.
- **B.** Parametrizável por copropriedade.
- **C.** Sem limite.

>

### 13. Quais zonas exigem aprovação manual? (M7 D-3)

No fixture, o salão é manual e o BBQ é automático. **Correção (2026-12-10):** a spec dizia que a aprovação automática ignora o aforo físico (lotação), mas o código atual rejeita a reserva quando `guest_count` passa de `max_occupancy`, em qualquer modo de aprovação (`operations/store.ts`, `createReservation`).

- **A.** Regra configurável por zona, sempre checando o aforo.
- **B.** Todas manuais.
- **C.** Todas automáticas.

>

### 14. Existe duração máxima de reserva? (M7 D-4)

A spec cita 4 horas para BBQ e salão, só no documento duplicado.

- **A.** Fixa em 4 horas.
- **B.** Parametrizável por zona.
- **C.** Sem limite.

>

### 15. O doc `modulo-reservas.md` deixa de dizer "Completo"? (M7 D-5)

Esse documento é uma duplicata do doc canônico de reservas e diz "Completo (2026-12-08)", enquanto o código só persiste áreas e reservas (migration `0013`).

- **A.** Sim: marcá-lo como duplicata e apontar para a spec técnica do M7.
- **B.** Não: manter como está.

>

### 16. App nativo do residente, marketplace e sincronização com calendários externos ficam fora do sistema? (M7 D-8)

- **A.** Ficam fora.
- **B.** Algum deles entra (diga quais).

>

## 5. Portal do proveedor (M43) e obrigações fiscais (M44)

### 17. A rota pública do portal do proveedor é no singular ou no plural? (M43 D-1)

O documento e o código já usam o plural (`/v1/public/vendor-bids/:token`); falta a sua confirmação.

- **A.** Plural (o que já está).
- **B.** Singular.

>

### 18. A abertura das propostas é feita por dois papéis distintos do consejo? (M43 D-3)

A spec propõe presidente e secretario, em papéis diferentes. A validade legal dessa regra é do asesor (veja o outro questionário); aqui é só a regra de produto.

- **A.** Sim: presidente e secretario, papéis distintos.
- **B.** Outra composição (descreva).

>

### 19. A emissão e o envio de documentos fiscais ficam fora do calendário de obrigações (M44)? (M44 D-7) **(+revisor fiscal)**

A spec os coloca no módulo fiscal (M13).

- **A.** Ficam fora do M44.
- **B.** Entram no M44.

>

## Mais alguma coisa?

Algo que não perguntamos e deveríamos saber para destravar a onda 1, ou uma decisão que você prefere tomar numa ordem diferente?

>
