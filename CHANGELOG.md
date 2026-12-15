# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.9.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.8.0...v0.9.0) (2026-12-14)


### Features

* **agent-runtime:** approval/untrusted/secret gates ([#579](https://github.com/jcafeitosa/GestiaPH/issues/579)-581) ([#835](https://github.com/jcafeitosa/GestiaPH/issues/835)) ([974d325](https://github.com/jcafeitosa/GestiaPH/commit/974d3252142290bfa9539875b529f377708e22a2))
* **attendance:** turno/puesto/policy/exception + overtime pre-approval ([#551](https://github.com/jcafeitosa/GestiaPH/issues/551)-554, [#360](https://github.com/jcafeitosa/GestiaPH/issues/360)) ([#842](https://github.com/jcafeitosa/GestiaPH/issues/842)) ([abecc06](https://github.com/jcafeitosa/GestiaPH/commit/abecc06623623ff805a36a7217389599bb8644ab))
* **communications:** M6 announcements read+deliveries ([#558](https://github.com/jcafeitosa/GestiaPH/issues/558)-567) ([#845](https://github.com/jcafeitosa/GestiaPH/issues/845)) ([f6039d8](https://github.com/jcafeitosa/GestiaPH/commit/f6039d890db8a7faf1f02ca5eb2fdef4c186e471))
* **fiscal:** DIAN numbering queue + shipment entries ([#531](https://github.com/jcafeitosa/GestiaPH/issues/531)-535, [#296](https://github.com/jcafeitosa/GestiaPH/issues/296)) ([#844](https://github.com/jcafeitosa/GestiaPH/issues/844)) ([9e13d82](https://github.com/jcafeitosa/GestiaPH/commit/9e13d82069d7c61e9b60e142814df6903a02fd51))
* **m69+onb1:** index fix, strict dates, cursor validation, employment ([#661](https://github.com/jcafeitosa/GestiaPH/issues/661)-682, [#572](https://github.com/jcafeitosa/GestiaPH/issues/572)-573) ([#839](https://github.com/jcafeitosa/GestiaPH/issues/839)) ([c53089c](https://github.com/jcafeitosa/GestiaPH/commit/c53089ce461b58bf8055242c342c93aab91b2f2e))
* **marketing:** legal copy + CSP + battlecards ([#651](https://github.com/jcafeitosa/GestiaPH/issues/651), [#321](https://github.com/jcafeitosa/GestiaPH/issues/321)-325, [#271](https://github.com/jcafeitosa/GestiaPH/issues/271)) ([#847](https://github.com/jcafeitosa/GestiaPH/issues/847)) ([ba5b99e](https://github.com/jcafeitosa/GestiaPH/commit/ba5b99e3aa3f2b335ed64f968403fe54d4e0dcd2))
* **reservations:** blackouts/motivo/M6/residente/idempotency ([#568](https://github.com/jcafeitosa/GestiaPH/issues/568)-571, [#309](https://github.com/jcafeitosa/GestiaPH/issues/309)) ([#838](https://github.com/jcafeitosa/GestiaPH/issues/838)) ([d0bc0d3](https://github.com/jcafeitosa/GestiaPH/commit/d0bc0d3e2a5785e0cea39e1835c44d24cadad25b))


### Bug Fixes

* **ci:** graceful shutdown + ci-ok + audit ([#330](https://github.com/jcafeitosa/GestiaPH/issues/330), [#364](https://github.com/jcafeitosa/GestiaPH/issues/364), [#326](https://github.com/jcafeitosa/GestiaPH/issues/326), [#262](https://github.com/jcafeitosa/GestiaPH/issues/262), [#636](https://github.com/jcafeitosa/GestiaPH/issues/636)) ([#846](https://github.com/jcafeitosa/GestiaPH/issues/846)) ([e2c190c](https://github.com/jcafeitosa/GestiaPH/commit/e2c190c7f8b69c289283538de6c0a9469e318028))
* **core:** session cache + N+1 + tx reuse + unwrapped routes ([#288](https://github.com/jcafeitosa/GestiaPH/issues/288), [#358](https://github.com/jcafeitosa/GestiaPH/issues/358), [#352](https://github.com/jcafeitosa/GestiaPH/issues/352), [#353](https://github.com/jcafeitosa/GestiaPH/issues/353)) ([#849](https://github.com/jcafeitosa/GestiaPH/issues/849)) ([f3494cd](https://github.com/jcafeitosa/GestiaPH/commit/f3494cd9c3c27ba9771f5311f9b5ebb9780bfa9e))
* **finance:** Wompi webhook + month-close contract ([#345](https://github.com/jcafeitosa/GestiaPH/issues/345), [#349](https://github.com/jcafeitosa/GestiaPH/issues/349), [#402](https://github.com/jcafeitosa/GestiaPH/issues/402)) ([#848](https://github.com/jcafeitosa/GestiaPH/issues/848)) ([8cbd618](https://github.com/jcafeitosa/GestiaPH/commit/8cbd61803424ce4ea9eb2a0c4945a82fbf196d7e))
* **router:** portable timeout, exact Bearer, port 0, fcntl lock ([#642](https://github.com/jcafeitosa/GestiaPH/issues/642)-652) ([#840](https://github.com/jcafeitosa/GestiaPH/issues/840)) ([714f1e5](https://github.com/jcafeitosa/GestiaPH/commit/714f1e5c7c9d1f3e5cae7f26bd43a9c108b83c0b))
* **security:** procurement RLS boot + custody docs + ADR-054 ([#617](https://github.com/jcafeitosa/GestiaPH/issues/617), [#633](https://github.com/jcafeitosa/GestiaPH/issues/633), [#635](https://github.com/jcafeitosa/GestiaPH/issues/635), [#669](https://github.com/jcafeitosa/GestiaPH/issues/669)) ([#841](https://github.com/jcafeitosa/GestiaPH/issues/841)) ([9c65ee8](https://github.com/jcafeitosa/GestiaPH/commit/9c65ee809438f240782500096462810c52ce622b))
* **web:** no-access page + next preserved on 401 ([#613](https://github.com/jcafeitosa/GestiaPH/issues/613), [#374](https://github.com/jcafeitosa/GestiaPH/issues/374)) ([#836](https://github.com/jcafeitosa/GestiaPH/issues/836)) ([398b7cb](https://github.com/jcafeitosa/GestiaPH/commit/398b7cb8b23b1bc016b3e847aa62b32612b201b7))

## [0.8.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.7.0...v0.8.0) (2026-12-14)


### Features

* **agent-os:** real /agentes surface (no mock, mandate projection) ([#829](https://github.com/jcafeitosa/GestiaPH/issues/829)) ([31f5dfc](https://github.com/jcafeitosa/GestiaPH/commit/31f5dfcdcd8ee07d28cb0dd17935fe1145474607))
* **agent-runtime:** probe platform API health from headless runtime ([#822](https://github.com/jcafeitosa/GestiaPH/issues/822)) ([47e0432](https://github.com/jcafeitosa/GestiaPH/commit/47e04328bdd6f7a6e9783d8048951609b29b74bd))
* **agent-runtime:** real NATS JetStream transport (opt-in profile) ([#827](https://github.com/jcafeitosa/GestiaPH/issues/827)) ([40c8910](https://github.com/jcafeitosa/GestiaPH/commit/40c891018937e8171447443eccca9cd1e12fe740))
* **auth:** jwks table for runtime JWT keys ([#588](https://github.com/jcafeitosa/GestiaPH/issues/588), migration 0122) ([#825](https://github.com/jcafeitosa/GestiaPH/issues/825)) ([ce3788a](https://github.com/jcafeitosa/GestiaPH/commit/ce3788a7a1684a1be006908f17e96ea084de5958))
* **operations:** parcel custody persistence ([#220](https://github.com/jcafeitosa/GestiaPH/issues/220) port, migration 0123) ([#828](https://github.com/jcafeitosa/GestiaPH/issues/828)) ([118bdef](https://github.com/jcafeitosa/GestiaPH/commit/118bdefeb33586cb405b3825f46978b6d50ea1e8))
* **operations:** visitor registration (port [#219](https://github.com/jcafeitosa/GestiaPH/issues/219) m3, migration 0124) ([#833](https://github.com/jcafeitosa/GestiaPH/issues/833)) ([de84c2b](https://github.com/jcafeitosa/GestiaPH/commit/de84c2b5e4b48e9b9811c9cc1002ff405755351c))
* **platform:** NATS JetStream provisioning per organization (ADR-020/026) ([#830](https://github.com/jcafeitosa/GestiaPH/issues/830)) ([e676a1d](https://github.com/jcafeitosa/GestiaPH/commit/e676a1d4fb9b5d333a160b85a207aaeb13948f44))


### Bug Fixes

* **desktop:** remove dead account-bridge residue from session wiring ([#832](https://github.com/jcafeitosa/GestiaPH/issues/832)) ([ff5b967](https://github.com/jcafeitosa/GestiaPH/commit/ff5b9671641eb2faff8826a938be74ef404bff28))
* **desktop:** wire partition transport into central auth manager ([#824](https://github.com/jcafeitosa/GestiaPH/issues/824)) ([713fcde](https://github.com/jcafeitosa/GestiaPH/commit/713fcde06ebffa64bcaadfc742c22fb4d50e0456))

## [0.7.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.6.0...v0.7.0) (2026-12-14)


### Features

* **operations:** convivencia due-process persistence (port of [#232](https://github.com/jcafeitosa/GestiaPH/issues/232)) ([#820](https://github.com/jcafeitosa/GestiaPH/issues/820)) ([48d3d42](https://github.com/jcafeitosa/GestiaPH/commit/48d3d429a7360e4771fb2aea3591b05b9a47108c))
* **operations:** SAC tiers, SLA and ticket policy (port of [#233](https://github.com/jcafeitosa/GestiaPH/issues/233)) ([#821](https://github.com/jcafeitosa/GestiaPH/issues/821)) ([6d1e471](https://github.com/jcafeitosa/GestiaPH/commit/6d1e471c0bf08c3abef2373e3eebc8c54f53798b))
* **pqrs:** assign/answer/escalate with append-only history (port of [#231](https://github.com/jcafeitosa/GestiaPH/issues/231)) ([#818](https://github.com/jcafeitosa/GestiaPH/issues/818)) ([d49e574](https://github.com/jcafeitosa/GestiaPH/commit/d49e574176cbc4cb55537cbe005dc4d3cdff2032))
* **web:** LiveKit ingress/SIP compose services and nginx CSP template ([#142](https://github.com/jcafeitosa/GestiaPH/issues/142)) ([#142](https://github.com/jcafeitosa/GestiaPH/issues/142)) ([516a0bb](https://github.com/jcafeitosa/GestiaPH/commit/516a0bbdbf9c4402bd09c228ed21913b15cf01ee))


### Bug Fixes

* **web:** merge duplicate /proveedor/ nginx location ([#816](https://github.com/jcafeitosa/GestiaPH/issues/816)) ([ad7870f](https://github.com/jcafeitosa/GestiaPH/commit/ad7870f4df633f319d66191a0e39016c2b8eccab))

## [0.6.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.5.0...v0.6.0) (2026-12-14)


### Features

* **agent-os:** M42 governance core + usage aggregate (migrations 0117/0118) ([#810](https://github.com/jcafeitosa/GestiaPH/issues/810)) ([4aa1811](https://github.com/jcafeitosa/GestiaPH/commit/4aa1811116c7c53649a4489adb464cddca8b6a2c))
* **agent-runtime:** incorporate OpenBot runtime and desktop fork ([#806](https://github.com/jcafeitosa/GestiaPH/issues/806)) ([bbba008](https://github.com/jcafeitosa/GestiaPH/commit/bbba008c54d2070008acae1ca7228df30281c22d))
* **agent-runtime:** incorporate OpenBot runtime and desktop fork ([#811](https://github.com/jcafeitosa/GestiaPH/issues/811)) ([d844d0f](https://github.com/jcafeitosa/GestiaPH/commit/d844d0f3f0ef5a03bbedbf2b2c7da0f6afe5162d))
* **desktop-auth:** Better Auth session partition + login disable + wiring ([#814](https://github.com/jcafeitosa/GestiaPH/issues/814)) ([aa2d0fe](https://github.com/jcafeitosa/GestiaPH/commit/aa2d0fec5899411ea9bd4f451f526159edaef005))
* **m18:** nucleo de mudanzas move policy y solicitudes (0114, recorte del [#243](https://github.com/jcafeitosa/GestiaPH/issues/243)) ([#782](https://github.com/jcafeitosa/GestiaPH/issues/782)) ([c8a48ac](https://github.com/jcafeitosa/GestiaPH/commit/c8a48ac73b5bd7dff083f9f5d96f88b1b2e792a2))
* **m19:** LlmProvider registro de execucoes e orcamento por tenant (0115, recorte del [#244](https://github.com/jcafeitosa/GestiaPH/issues/244)) ([#788](https://github.com/jcafeitosa/GestiaPH/issues/788)) ([99756b8](https://github.com/jcafeitosa/GestiaPH/commit/99756b85c0596c90d0eeecf7f15ac1d7099d2dbf))
* **m23:** patrimonio y activos bienes comunes (0111, recorte del [#466](https://github.com/jcafeitosa/GestiaPH/issues/466)) ([#756](https://github.com/jcafeitosa/GestiaPH/issues/756)) ([74d36eb](https://github.com/jcafeitosa/GestiaPH/commit/74d36eb2791f7982c0338c08c5daeabf05b2caae))
* **m26:** seguros y riesgos polizas siniestros renovaciones (0112, recorte del [#467](https://github.com/jcafeitosa/GestiaPH/issues/467)) ([#774](https://github.com/jcafeitosa/GestiaPH/issues/774)) ([8f2f74d](https://github.com/jcafeitosa/GestiaPH/commit/8f2f74d79426a166ddf5504641844f040707cf1c))
* OpenAPI residuals registry and generator fix (item 79) ([#805](https://github.com/jcafeitosa/GestiaPH/issues/805)) ([a48c6ed](https://github.com/jcafeitosa/GestiaPH/commit/a48c6ed4cbe6289b71d930262247625bb39537d3))
* **openbot:** PQRS agent tools with shared role gate and gated /v1/agents ([#812](https://github.com/jcafeitosa/GestiaPH/issues/812)) ([d14f7e0](https://github.com/jcafeitosa/GestiaPH/commit/d14f7e094d9fadfac14915cef2407d61a537ddec))
* **operations:** f2 domain policies M3/M4/M5/M25/M33/M72 (recorte sem migration) ([#797](https://github.com/jcafeitosa/GestiaPH/issues/797)) ([f404352](https://github.com/jcafeitosa/GestiaPH/commit/f404352e1eaf29f514f6e94b4b0c81d0bac3c7ad))
* **seed:** lote 12.1 coeficientes, payment intents y oncall (frente C) ([#801](https://github.com/jcafeitosa/GestiaPH/issues/801)) ([a5b8141](https://github.com/jcafeitosa/GestiaPH/commit/a5b8141e5151e9758efef2be088fc05cfea092ec))
* **web:** B1.2 plataforma Cumplimiento audit log page (support-sessions, D16 read-only) ([#786](https://github.com/jcafeitosa/GestiaPH/issues/786)) ([eb0b14f](https://github.com/jcafeitosa/GestiaPH/commit/eb0b14fd154767cc6dd759ba18a59ddb16ff1e5c))
* **web:** M18 mudanzas console + held-units endpoint (frente C) ([#790](https://github.com/jcafeitosa/GestiaPH/issues/790)) ([af13b86](https://github.com/jcafeitosa/GestiaPH/commit/af13b867071af9bbfa0b2092f2e294711ad950c6))
* **web:** M39 asistencia console in es-CO (recorte do [#510](https://github.com/jcafeitosa/GestiaPH/issues/510)) ([#765](https://github.com/jcafeitosa/GestiaPH/issues/765)) ([d60a839](https://github.com/jcafeitosa/GestiaPH/commit/d60a839351ff417aa27e38ca2a9d1a2304353000))
* **web:** M53 fraud holds console /consejo/retenciones (frente C) ([#795](https://github.com/jcafeitosa/GestiaPH/issues/795)) ([a4e8002](https://github.com/jcafeitosa/GestiaPH/commit/a4e80025d8d6c192fb3ef8b4f02f4af1e7adb2dc))
* **web:** M6 announcements console /comunicaciones (frente C) ([#815](https://github.com/jcafeitosa/GestiaPH/issues/815)) ([673dbae](https://github.com/jcafeitosa/GestiaPH/commit/673dbae99f9511e1b1511152b0d6fb59ab3505f5))


### Bug Fixes

* **api:** isolate operations fixtures from request runtime (recorte do [#732](https://github.com/jcafeitosa/GestiaPH/issues/732)) ([#793](https://github.com/jcafeitosa/GestiaPH/issues/793)) ([e09125c](https://github.com/jcafeitosa/GestiaPH/commit/e09125c9f8e61c193a6dfbfe592faa61423f62ca))
* **auth:** dedicated gestiaph_auth role grants and auth-domain reads ([#807](https://github.com/jcafeitosa/GestiaPH/issues/807)) ([26676e7](https://github.com/jcafeitosa/GestiaPH/commit/26676e79fbc8fdefd5ff64613ec61509b334490a))
* **m13:** DIAN numbering RLS no-reuse tenant-checked queue (0113, recorte del [#595](https://github.com/jcafeitosa/GestiaPH/issues/595)) ([#780](https://github.com/jcafeitosa/GestiaPH/issues/780)) ([6477b4c](https://github.com/jcafeitosa/GestiaPH/commit/6477b4cf015d22414a654f5f5683b2d0a9e711c3))
* **openbot:** correct portal deep links ([#766](https://github.com/jcafeitosa/GestiaPH/issues/766)) ([d446f7b](https://github.com/jcafeitosa/GestiaPH/commit/d446f7b114e9841e23a319d7417d18766d6227d1))
* **seed:** add PQRS demo fixture (recorte de [#760](https://github.com/jcafeitosa/GestiaPH/issues/760)/[#729](https://github.com/jcafeitosa/GestiaPH/issues/729)) ([#796](https://github.com/jcafeitosa/GestiaPH/issues/796)) ([ec9cb33](https://github.com/jcafeitosa/GestiaPH/commit/ec9cb33bcfec46eaa1f917742ba328c5ccac8720))

## [0.5.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.4.0...v0.5.0) (2026-12-13)


### Features

* **attendance:** M39 time entries table and endpoints (0106, recorte do [#514](https://github.com/jcafeitosa/GestiaPH/issues/514)) ([#698](https://github.com/jcafeitosa/GestiaPH/issues/698)) ([b10d787](https://github.com/jcafeitosa/GestiaPH/commit/b10d78711b135f2d62ebd8124997ba050ad3ea52))
* **contracts:** validate versioned L1 legal policy ([#711](https://github.com/jcafeitosa/GestiaPH/issues/711)) ([08ac465](https://github.com/jcafeitosa/GestiaPH/commit/08ac465ac97a3a6ae90cd80b2ee20df44d54ab70))
* **events:** shared event catalog, relay composition root, M74 push consumer slice ([#734](https://github.com/jcafeitosa/GestiaPH/issues/734)) ([2afbe20](https://github.com/jcafeitosa/GestiaPH/commit/2afbe20c547ed190e5e007d8c5080b3eb5286c22))
* **m24:** vendors y contratos proveedores (0110, recorte del [#583](https://github.com/jcafeitosa/GestiaPH/issues/583)) ([#749](https://github.com/jcafeitosa/GestiaPH/issues/749)) ([d39a771](https://github.com/jcafeitosa/GestiaPH/commit/d39a7718b1d664a24e48006ff5c5bdabee1e17b9))
* **m34:** audit_log append-only com cadeia de hash (0109, recorte do [#597](https://github.com/jcafeitosa/GestiaPH/issues/597)) ([#742](https://github.com/jcafeitosa/GestiaPH/issues/742)) ([e38c29a](https://github.com/jcafeitosa/GestiaPH/commit/e38c29ad8ce1b1d4f6bda793979e82dcc28b23d2))
* **plataforma:** B1.2 Soporte page with my active support sessions ([#750](https://github.com/jcafeitosa/GestiaPH/issues/750)) ([6c00309](https://github.com/jcafeitosa/GestiaPH/commit/6c003095b4ddd830507d032e2485d3ad027e996d))
* **web:** M17 encuestas UI over ready polls backend (Onda 1) ([#739](https://github.com/jcafeitosa/GestiaPH/issues/739)) ([e8cd9d9](https://github.com/jcafeitosa/GestiaPH/commit/e8cd9d90e5101482d39b3628d611884230ec0d4d))


### Bug Fixes

* **db:** grant tenant RLS policies to gestiaph_app instead of public (0108, recorte do [#634](https://github.com/jcafeitosa/GestiaPH/issues/634)) ([#701](https://github.com/jcafeitosa/GestiaPH/issues/701)) ([e7e48f6](https://github.com/jcafeitosa/GestiaPH/commit/e7e48f630bf5aa1b36541677d891be16795ece28))
* **docker:** remediate Trivy release image findings ([#710](https://github.com/jcafeitosa/GestiaPH/issues/710)) ([92b3f61](https://github.com/jcafeitosa/GestiaPH/commit/92b3f61962751d2402482e4cd72470221edd607f))
* **governance:** gate M36 vote affordance by server capability ([#690](https://github.com/jcafeitosa/GestiaPH/issues/690)) ([be8c5b7](https://github.com/jcafeitosa/GestiaPH/commit/be8c5b75c43b34b8003bbf0edd47cc2be47cecb4))
* **infra:** start SeaweedFS filer and load its S3 identity ([#168](https://github.com/jcafeitosa/GestiaPH/issues/168)) ([f190b13](https://github.com/jcafeitosa/GestiaPH/commit/f190b13886837c4cc157016c24a12819589fb799))
* **m52:** align spec with published workforce role catalog ([#730](https://github.com/jcafeitosa/GestiaPH/issues/730)) ([fc5af54](https://github.com/jcafeitosa/GestiaPH/commit/fc5af5428aef59a875fc2523a3ac480b598cddc9))
* **web:** show radicado in PQRS confirmation ([#696](https://github.com/jcafeitosa/GestiaPH/issues/696)) ([97da8de](https://github.com/jcafeitosa/GestiaPH/commit/97da8deffd1894d76cab9b1072dd45d3850627b1))

## [0.4.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.3.0...v0.4.0) (2026-12-12)


### Features

* **ai:** add versioned Codex CLI wrapper with critical, leader and worker profiles ([#484](https://github.com/jcafeitosa/GestiaPH/issues/484)) ([402776d](https://github.com/jcafeitosa/GestiaPH/commit/402776d738253e76213c1c1fddd80a3dfa21e906))
* **ai:** proactive model router across Claude, Codex and NVIDIA NIM ([#518](https://github.com/jcafeitosa/GestiaPH/issues/518)) ([4d12710](https://github.com/jcafeitosa/GestiaPH/commit/4d12710f8e18682a6ffb7df027598709a807600e))
* **ai:** route primary model first, never Claude in the chain ([#628](https://github.com/jcafeitosa/GestiaPH/issues/628)) ([f9cf282](https://github.com/jcafeitosa/GestiaPH/commit/f9cf282837fda063d9fe6d80b549a2ab174ead6e))
* **api:** add space_node tree and T1-T3 typology templates (M67 S1) ([1efb34b](https://github.com/jcafeitosa/GestiaPH/commit/1efb34bd019884bd54396b6be0128b80b9b17131))
* **api:** arvore espacial e templates T1-T3 (M67 S1) ([1d1f72d](https://github.com/jcafeitosa/GestiaPH/commit/1d1f72d39c4e1a8b4ed35b99fd851f9e575f874a))
* **api:** catálogo unit_kind e backfill de kind_code (M67 S2) ([304c004](https://github.com/jcafeitosa/GestiaPH/commit/304c004b3d5ed560f5afd707677311aedf54c0f3))
* **api:** código de pareamento de uso único para enrolamento de borda (P2, fatia 1) ([b44e697](https://github.com/jcafeitosa/GestiaPH/commit/b44e6977366a1c8707a2c462fa8c9afc4e9383ee))
* **api:** configurable walkie channels per coproperty (M65 slice 10, migration 0038) ([1effc06](https://github.com/jcafeitosa/GestiaPH/commit/1effc066a8f785f12876c3753c70fcf0083cfc0b))
* **api:** configurable walkie channels per coproperty (slice 10, migration 0038) ([27b0aa5](https://github.com/jcafeitosa/GestiaPH/commit/27b0aa5d14baec044456a5a00b5b43c97fd26084))
* **api:** drain in-flight requests and close the DB pool on SIGTERM/SIGINT ([#212](https://github.com/jcafeitosa/GestiaPH/issues/212)) ([60b5616](https://github.com/jcafeitosa/GestiaPH/commit/60b561600a63a95c8ad337f9de611c7612facd07))
* **api:** edge device, camera and event tables with tenant-bound FKs (ADR-031 P1) ([c9c0fa0](https://github.com/jcafeitosa/GestiaPH/commit/c9c0fa00395a82ea1cbf6933f747489af0782563))
* **api:** expand dev seed fixtures with dated dashboard data ([632b3e7](https://github.com/jcafeitosa/GestiaPH/commit/632b3e7d8646f4a7e9687b519b99b755c23913c4))
* **api:** F4 governo (M10, M44, M34-1, M36, proxy_power) núcleos de domínio e relay do outbox ([affd4d2](https://github.com/jcafeitosa/GestiaPH/commit/affd4d20aa1e3ed4be331b22cae3132955edd6db))
* **api:** intercom token checks the unit under RLS and logs issuance (slice 1b, G-LK) ([bd82766](https://github.com/jcafeitosa/GestiaPH/commit/bd8276643ac58488d2796f6c1bea955cc644d142))
* **api:** intercom token checks unit under RLS and logs issuance (slice 1b) ([9515f94](https://github.com/jcafeitosa/GestiaPH/commit/9515f94c1870dcc054fbeef7960237319b4445e5))
* **api:** LiveKit token endpoint and compose service (slice 1, ADR-028, M65) ([a9ec0cf](https://github.com/jcafeitosa/GestiaPH/commit/a9ec0cff08101c898aae2a0b05bb96365163603e))
* **api:** M10 assembly domain core (state machine, quorum, votes) ([6e5833b](https://github.com/jcafeitosa/GestiaPH/commit/6e5833b68a3215b96913680663659484d8f50ac7))
* **api:** M10 majorities and quorum per Ley 675 arts. 45-46 ([dbabdfe](https://github.com/jcafeitosa/GestiaPH/commit/dbabdfe6700ef1fccf4c55406ee496f5d4793608))
* **api:** M34-1 audit trail domain core (hash chain, PII guard) ([d5fea02](https://github.com/jcafeitosa/GestiaPH/commit/d5fea02a7ae2abd4562e81c960b8b83d720e7fcb))
* **api:** M36 approvals and signature domain core ([4081acd](https://github.com/jcafeitosa/GestiaPH/commit/4081acd00311f87bca24dc04bc1dd5744e92df6c))
* **api:** M44 obligations domain core ([b2c5e36](https://github.com/jcafeitosa/GestiaPH/commit/b2c5e36f2c213d99cec82990142957ae725de1f7))
* **api:** one-time pairing code for edge enrollment (ADR-031, M71 P2 slice 1) ([9555a62](https://github.com/jcafeitosa/GestiaPH/commit/9555a62e5a7c0d6a757295ad3f10a818c899aac3))
* **api:** provisional recording defaults and retention per room kind (G-LK-REC) ([fecc590](https://github.com/jcafeitosa/GestiaPH/commit/fecc590b33f098e07d0485f355a6628313c14563))
* **api:** proxy_power domain core (Bogota-day windows) ([0bccfce](https://github.com/jcafeitosa/GestiaPH/commit/0bccfcea03b809aadbef500f6e50f76bc2354d7c))
* **api:** recording consent and egress start routes (M65 slice 4, G-LK-REC) ([8fb65cc](https://github.com/jcafeitosa/GestiaPH/commit/8fb65cc34a094072a7cb188d2b508a039f136624))
* **api:** recording consent and egress start routes (slice 4, G-LK-REC) ([fd481c2](https://github.com/jcafeitosa/GestiaPH/commit/fd481c2cd1fdd906368d4c6adce43e23466df024))
* **api:** recording start policy for assembly rooms (slice 4, G-LK-REC) ([b7dd9ce](https://github.com/jcafeitosa/GestiaPH/commit/b7dd9ce9427a85a24a94712e1cabca2b5a00eff7))
* **api:** RED metrics, redacted access logs and /metrics ([#483](https://github.com/jcafeitosa/GestiaPH/issues/483)) ([15dd60a](https://github.com/jcafeitosa/GestiaPH/commit/15dd60a6f08b1b94117a8d0e5bf5ad7188adba59))
* **api:** reject non-https or local public origins in production ([#150](https://github.com/jcafeitosa/GestiaPH/issues/150)) ([88eae06](https://github.com/jcafeitosa/GestiaPH/commit/88eae06453833450862b217f500b317703503abe))
* **api:** request/response schemas for every route, contract tests per domain, 100% schema gate ([8b4158e](https://github.com/jcafeitosa/GestiaPH/commit/8b4158e6f133a194df49596a39621ec1b5453650))
* **api:** route catalog and versioned OpenAPI with CI drift gate ([#214](https://github.com/jcafeitosa/GestiaPH/issues/214)) ([d8165dc](https://github.com/jcafeitosa/GestiaPH/commit/d8165dc85d61a50cef2039178907501db2d48511))
* **api:** schemas for every route and a 100% OpenAPI gate ([c419a70](https://github.com/jcafeitosa/GestiaPH/commit/c419a70e4dd67130a7b82da6fa34ce6fdfed797e))
* **api:** space_node routes for the copropiedad tree (M67 S3) ([#160](https://github.com/jcafeitosa/GestiaPH/issues/160)) ([daada48](https://github.com/jcafeitosa/GestiaPH/commit/daada481e7cbba7c5a60d9e8813cf5f12292f644))
* **api:** structured error logs, request id end to end, process fault handlers ([#638](https://github.com/jcafeitosa/GestiaPH/issues/638)) ([05d20c1](https://github.com/jcafeitosa/GestiaPH/commit/05d20c18727cfaf4200dcab9b49acfb779d97208))
* **api:** tabelas de borda, câmeras e eventos com isolamento por tenant (P1 do vídeo) ([5e843d0](https://github.com/jcafeitosa/GestiaPH/commit/5e843d0f641050a16e1b5496058dc9158a266c61))
* **api:** um formato de erro para todas as rotas (snake_case) ([#481](https://github.com/jcafeitosa/GestiaPH/issues/481)) ([bce304d](https://github.com/jcafeitosa/GestiaPH/commit/bce304de6fd70542c29eacaf296bce550a0c70ef))
* **api:** unit_kind catalogue and kind_code backfill (M67 S2, G-DATA) ([4b8b33e](https://github.com/jcafeitosa/GestiaPH/commit/4b8b33e8b02588ee1998f32e9772612c8eb37e4d))
* **api:** verify LiveKit webhooks and parse room names (slice 2a, ADR-028 §7) ([5193998](https://github.com/jcafeitosa/GestiaPH/commit/5193998358969e4356ca71258c6de1a78aac1f3c))
* **api:** verify LiveKit webhooks and parse room names (slice 2a) ([d4abc73](https://github.com/jcafeitosa/GestiaPH/commit/d4abc73de207d53d9ff9c062e636827dcbd4f937))
* **api:** walkie-talkie channels for staff (M65 slice 10, first increment) ([75d6183](https://github.com/jcafeitosa/GestiaPH/commit/75d618335c0e5006d450154811a9c613aa259c40))
* **api:** walkie-talkie staff channels (slice 10, first increment) ([01da204](https://github.com/jcafeitosa/GestiaPH/commit/01da20414bbf703829b09efd69cd950c2035886c))
* **auth:** origin enforcement, rate limits and validation tests ([161266d](https://github.com/jcafeitosa/GestiaPH/commit/161266d10d5fe51e81a9b5b981eb29e489b79e48))
* **cctv:** camera rules for ingress (M65 slice 5a) ([c7c7e9c](https://github.com/jcafeitosa/GestiaPH/commit/c7c7e9c68d44d9ce73795a0b444713c0d3970783))
* **db:** 0091 funções SECURITY DEFINER do relay do outbox (gestiaph_relay) ([#273](https://github.com/jcafeitosa/GestiaPH/issues/273)) ([0aa4438](https://github.com/jcafeitosa/GestiaPH/commit/0aa4438f1ec7fc9a7e16786da1578e343deaa271))
* **db:** dev e CI com dono não superusuário (G-TENANT) ([d62b817](https://github.com/jcafeitosa/GestiaPH/commit/d62b817a6492235938747a10dd06b15e8cf42e8f))
* **db:** recording_consent table with tenant RLS (migration 0034, slice 4) ([cc80c6e](https://github.com/jcafeitosa/GestiaPH/commit/cc80c6e9932c640d8cecaa36858c007058633c06))
* **dev:** bun run dev com hot reload da API e do web ([#519](https://github.com/jcafeitosa/GestiaPH/issues/519)) ([5aa1f1d](https://github.com/jcafeitosa/GestiaPH/commit/5aa1f1d37c80ffe7a5b8a13bd2c7a0609e18e678))
* **edge:** catalog the pairing routes in OpenAPI ([329fb59](https://github.com/jcafeitosa/GestiaPH/commit/329fb598dd94e373e7f38dad87ff3ca7f4cb77fa))
* **edge:** emparejamiento zero-touch (M71 P2 slice 2) ([f074b23](https://github.com/jcafeitosa/GestiaPH/commit/f074b23c8344ad2bd6e3909f3c0022e4c86a30cb))
* **edge:** pairing announce and claim flow (M71 P2 slice 2) ([004841f](https://github.com/jcafeitosa/GestiaPH/commit/004841f1bd57177decf50658d2b1d87460aeaec0))
* **edge:** persist validated detection events (P3 slice 1) ([#527](https://github.com/jcafeitosa/GestiaPH/issues/527)) ([60b3e08](https://github.com/jcafeitosa/GestiaPH/commit/60b3e086bd0f6ce5a97462d85d5730e43d59e191))
* **edge:** renumber edge_announce to 0087 at the queue turn ([59c5d16](https://github.com/jcafeitosa/GestiaPH/commit/59c5d16834f6b6d1dcaa2fa1a65ee802536bcb2e))
* **edge:** schemas for the public pairing routes; merge main ([0090890](https://github.com/jcafeitosa/GestiaPH/commit/00908904d63ab05dd9ad5df0b11ed24b8a8ac11a))
* **events:** outbox relay with handler registry by event-type prefix ([eb40ab5](https://github.com/jcafeitosa/GestiaPH/commit/eb40ab544628f7f438107851d354d1f4ff296eec))
* **events:** outbox stores, retry append, PII guard in event payloads ([9d37324](https://github.com/jcafeitosa/GestiaPH/commit/9d37324142bfc822fcd8d4362b3e765c342d2413))
* **finance:** pure domain cores for M8, M9, M13, M24, M35, M45 ([#195](https://github.com/jcafeitosa/GestiaPH/issues/195)) ([0681ca1](https://github.com/jcafeitosa/GestiaPH/commit/0681ca1daa088dbcd84ea3d87698ab1c95a153e8))
* **finance:** Wompi split planner (sandbox) and dunning plan ([#525](https://github.com/jcafeitosa/GestiaPH/issues/525)) ([ce89355](https://github.com/jcafeitosa/GestiaPH/commit/ce89355ba031b0c2297076d7f2678104180d6324))
* **fiscal:** require FAI03 CUFE on talonario contingency reference ([#609](https://github.com/jcafeitosa/GestiaPH/issues/609)) ([d9c761f](https://github.com/jcafeitosa/GestiaPH/commit/d9c761f2041fb5af6e580c201900b848946a63d6))
* **infra:** ADR-033 I0 staging-local IaC base ([#246](https://github.com/jcafeitosa/GestiaPH/issues/246)) ([5df54ad](https://github.com/jcafeitosa/GestiaPH/commit/5df54ad193ebfddcf775a8b37b500ee40f3cb1ec))
* **intranet:** M69 slice 1, news, notices and utilities ([#281](https://github.com/jcafeitosa/GestiaPH/issues/281)) ([6ca1e9c](https://github.com/jcafeitosa/GestiaPH/commit/6ca1e9ce23520fea9ee0b60651ef8ba02cd582c6))
* **intranet:** M69 slice 2, agenda, RSVP and ICS export ([#576](https://github.com/jcafeitosa/GestiaPH/issues/576)) ([6154abb](https://github.com/jcafeitosa/GestiaPH/commit/6154abb409805c9d8f8c00b1c09107fd3fc76086))
* **intranet:** M69 slice 4, marketplace client for the M27 vitrine contract ([#471](https://github.com/jcafeitosa/GestiaPH/issues/471)) ([e654873](https://github.com/jcafeitosa/GestiaPH/commit/e654873b301bae3bcba3ced08cfb6e1b57c8d9ac))
* LiveKit decision (ADR-028, M65) and slice 1 token endpoint ([7f37ba4](https://github.com/jcafeitosa/GestiaPH/commit/7f37ba48074b01fa4a91e0b3c40baaa2a561535e))
* **livekit:** add security alert panic and broadcast (M65 slice 11) ([6393274](https://github.com/jcafeitosa/GestiaPH/commit/639327437befd715dcb956c0b3e4ba3d9b29408e))
* **livekit:** emergency broadcast room grants (M65 slice 10) ([#526](https://github.com/jcafeitosa/GestiaPH/issues/526)) ([a2a0dac](https://github.com/jcafeitosa/GestiaPH/commit/a2a0dacc73e9bdc1cf6468de99bce3c4a3f0512d))
* **livekit:** walkie channel membership gates tokens ([#607](https://github.com/jcafeitosa/GestiaPH/issues/607)) ([ed236a7](https://github.com/jcafeitosa/GestiaPH/commit/ed236a7e9bca80737c259ff849ba960ceb2bd54d))
* **m11:** work-order policy, task lifecycle and PQRS-to-task link ([#218](https://github.com/jcafeitosa/GestiaPH/issues/218)) ([562cf15](https://github.com/jcafeitosa/GestiaPH/commit/562cf15d896265a650f9bdc01fd5e16e7e4a6658))
* **m12:** ACL de MQTT por papel e contrato de desbloqueio de porta (PR 1) ([#245](https://github.com/jcafeitosa/GestiaPH/issues/245)) ([9a09b57](https://github.com/jcafeitosa/GestiaPH/commit/9a09b57fd79f5c7bdfcd39ff561a5598f6138a76))
* **m17:** encuestas y votación ligera (backend) ([#223](https://github.com/jcafeitosa/GestiaPH/issues/223)) ([7231fbb](https://github.com/jcafeitosa/GestiaPH/commit/7231fbb7e06c1273c1cbe647583f59e92a869197))
* **m36:** consumo único de aprovação na mesma transação ([#505](https://github.com/jcafeitosa/GestiaPH/issues/505)) ([59d505e](https://github.com/jcafeitosa/GestiaPH/commit/59d505ec6cbc5327d04a2d46b5bab6e964a41585))
* **m39:** time-entry rules and contract for capacity 1 (QR and app) ([#492](https://github.com/jcafeitosa/GestiaPH/issues/492)) ([72c69e8](https://github.com/jcafeitosa/GestiaPH/commit/72c69e8944507bafa6055d97af143422d027c375))
* **m43:** vendor portal complete (token, sealed bids, countersigned opening) + M27 reviews contract ([#216](https://github.com/jcafeitosa/GestiaPH/issues/216)) ([231fe06](https://github.com/jcafeitosa/GestiaPH/commit/231fe0632fc88a0322b8023b00862c4cc854d490))
* **m44:** calendário com faixa de datas e leitura pelo director (D-4) ([#529](https://github.com/jcafeitosa/GestiaPH/issues/529)) ([6ac80fa](https://github.com/jcafeitosa/GestiaPH/commit/6ac80faee9c5201da7075f763c2b2470af54eb00))
* **m53:** anti-fraude core (evaluate acts before effect, hold and council release) ([#494](https://github.com/jcafeitosa/GestiaPH/issues/494)) ([4cbd13f](https://github.com/jcafeitosa/GestiaPH/commit/4cbd13f6463bcb26ce760583bf0714ee1ac87e02))
* **m6:** avisos de comunicaciones sobre el event store (PR 1) ([#242](https://github.com/jcafeitosa/GestiaPH/issues/242)) ([618ff9f](https://github.com/jcafeitosa/GestiaPH/commit/618ff9f645cdd76dcaa620b00cdfa2f0c34d2192))
* **m75:** analytics core migration with FORCE RLS (item 41, file only) ([#528](https://github.com/jcafeitosa/GestiaPH/issues/528)) ([ce85ec2](https://github.com/jcafeitosa/GestiaPH/commit/ce85ec2f51e3039ac8cce35d1d3ed088da276fa4))
* **m7:** reservation policy, approve/reject/cancel and lifecycle tests ([#205](https://github.com/jcafeitosa/GestiaPH/issues/205)) ([73d6fc0](https://github.com/jcafeitosa/GestiaPH/commit/73d6fc008a54f86720c0f64edd470bb345741671))
* **marketing,web:** redesign público com vidro, planos e login de marca ([d9e48cf](https://github.com/jcafeitosa/GestiaPH/commit/d9e48cff4f0e4f9549cc3cfb20890bc1b4303255))
* **marketing,web:** single theme icon cycling light, dark, system ([ca0c695](https://github.com/jcafeitosa/GestiaPH/commit/ca0c695baa1e875eacb59c4e249cd9485ea2a93e))
* **marketing,web:** single theme icon cycling light, dark, system ([625b2df](https://github.com/jcafeitosa/GestiaPH/commit/625b2df343ee57596e52c2035e61120debe1aefb))
* **marketing,web:** three-way theme (system, light, dark) on public pages and login ([c56c30a](https://github.com/jcafeitosa/GestiaPH/commit/c56c30a6c1453bb74ec067b2b4206b418189da1e))
* **marketing,web:** three-way theme (system, light, dark) on public pages and login ([0cf1c1d](https://github.com/jcafeitosa/GestiaPH/commit/0cf1c1d3b4a33a11d0333b4567654360fce81578))
* **marketing:** API build arg, security headers with CSP, robots/sitemap, noindex outside production ([#268](https://github.com/jcafeitosa/GestiaPH/issues/268)) ([81633f7](https://github.com/jcafeitosa/GestiaPH/commit/81633f78621ea88904931ade67602897365bbe53))
* **marketing:** copy para administradoras, piloto de 60 días y claims alinhados ao código ([#239](https://github.com/jcafeitosa/GestiaPH/issues/239)) ([225931c](https://github.com/jcafeitosa/GestiaPH/commit/225931c8f37fe953a54443c7e9490c997d2bfca2))
* **marketing:** formulário de piloto ligado ao M61 ([#255](https://github.com/jcafeitosa/GestiaPH/issues/255)) ([6cc7583](https://github.com/jcafeitosa/GestiaPH/commit/6cc75839610a8e919453190a702fc7c0b44cc8d3))
* **marketing:** páginas /privacidad y /terminos y consentimiento versionado ([#308](https://github.com/jcafeitosa/GestiaPH/issues/308)) ([0f25d4d](https://github.com/jcafeitosa/GestiaPH/commit/0f25d4d9e04a2546c10e01e3c37c230c5a806ddc))
* **marketing:** product-first landing order with use cases by actor ([2380d6f](https://github.com/jcafeitosa/GestiaPH/commit/2380d6f98183b833f45d98d7f2e018b7a7c44e67))
* **marketing:** product-first landing order with use cases by actor ([b63bdf8](https://github.com/jcafeitosa/GestiaPH/commit/b63bdf82158139bdb8c0d90939e0dce8d98f4c6c))
* **marketing:** remove footer text theme selector ([34d4522](https://github.com/jcafeitosa/GestiaPH/commit/34d4522240b695b5cd5d095657410860a11c31cd))
* **marketing:** remove footer text theme selector ([754fc08](https://github.com/jcafeitosa/GestiaPH/commit/754fc08f33e117f74ee58d8c7e057f13110c98a0))
* **marketing:** self-hosted cookieless analytics (Umami, opt-in) ([#465](https://github.com/jcafeitosa/GestiaPH/issues/465)) ([72121d7](https://github.com/jcafeitosa/GestiaPH/commit/72121d77a6977d3a6bbfe511c32364488e3eac03))
* **marketing:** Space Grotesk and Inter type pairing with aurora hero ([bdfef52](https://github.com/jcafeitosa/GestiaPH/commit/bdfef5279384da09e9478dcb26bb926c872b639c))
* **openapi:** document polls, push and reservation routes with contract tests ([#577](https://github.com/jcafeitosa/GestiaPH/issues/577)) ([cca83c8](https://github.com/jcafeitosa/GestiaPH/commit/cca83c86059ab4678312db300934ead7ac8f7333))
* **ops:** browser egress proxy for the agent browser ([#616](https://github.com/jcafeitosa/GestiaPH/issues/616)) ([0647666](https://github.com/jcafeitosa/GestiaPH/commit/0647666222c681fde8823f83b4185808727e6856))
* **ops:** plantão configurado por copropiedad (M52-14) ([c9fe005](https://github.com/jcafeitosa/GestiaPH/commit/c9fe0058701f7b7c2e1043b68b3b55cf9d0f9f44))
* **ops:** Postgres backup and restore drill with CI job and runbook ([#236](https://github.com/jcafeitosa/GestiaPH/issues/236)) ([d3586a4](https://github.com/jcafeitosa/GestiaPH/commit/d3586a4cfb77ec1a57550df0ae860e865d9d9d14))
* **payments:** persist payment intents and sign checkouts server-side ([#615](https://github.com/jcafeitosa/GestiaPH/issues/615)) ([f36721e](https://github.com/jcafeitosa/GestiaPH/commit/f36721e869555df5a90da0aa71df0e43366bbd29))
* **platform:** client accounts L0 with status history (M59) ([be827e2](https://github.com/jcafeitosa/GestiaPH/commit/be827e2d8dc1a09bd6b36b9e40bbd5388c535ce3))
* **platform:** compliance review of the support-session log and finance tenant-read enforcement (PLAT-15) ([5651d63](https://github.com/jcafeitosa/GestiaPH/commit/5651d63712eeacc1df0b8fafbe66c68e37b34e87))
* **platform:** L0 client accounts with status history (M59) ([6c697d5](https://github.com/jcafeitosa/GestiaPH/commit/6c697d561f91832a4d96c2b927c4120ef6aaebe6))
* **platform:** log de sessões de suporte para compliance e leitura de finance verificada (PLAT-15) ([ed2cb34](https://github.com/jcafeitosa/GestiaPH/commit/ed2cb34ba892660208f91caea24f38945c09ce0e))
* **platform:** M61 sales CRM L0 leads, pipeline and won handoff ([f186c46](https://github.com/jcafeitosa/GestiaPH/commit/f186c466651bac4732ecda6d78174c03b1f007a6))
* **platform:** M61 sales CRM L0 leads, pipeline and won handoff ([c222992](https://github.com/jcafeitosa/GestiaPH/commit/c222992c340e59221dfd84261e1edd685c321787))
* **platform:** M62 client onboarding L0 runs and ready gate ([2616ad7](https://github.com/jcafeitosa/GestiaPH/commit/2616ad7fb18220e0dc3eb9b1c3171728b63aabcb))
* **platform:** M62 client onboarding L0 runs, steps and ready gate ([9d3e04f](https://github.com/jcafeitosa/GestiaPH/commit/9d3e04fc0ebcdc596b6d7657ca7235d254cc0a80))
* **platform:** M63 operations L0 health, incidents, flags and job retry ([9bf7249](https://github.com/jcafeitosa/GestiaPH/commit/9bf72493aa1528b4ddc9ad05cde6a237d128346b))
* **platform:** M63 operations L0 health, incidents, flags and job retry ([46be62f](https://github.com/jcafeitosa/GestiaPH/commit/46be62f390f10b52306a8b2e83adbdf4bba0a0c4))
* **platform:** ONB-1 tenant_created con función SECURITY DEFINER auditada ([#276](https://github.com/jcafeitosa/GestiaPH/issues/276)) ([1d110ea](https://github.com/jcafeitosa/GestiaPH/commit/1d110ea93b1dcb577f6a9e0a11528ebcafc78f47))
* **platform:** pilot consent v2 with purpose and privacy policy link ([#502](https://github.com/jcafeitosa/GestiaPH/issues/502)) ([66dd6da](https://github.com/jcafeitosa/GestiaPH/commit/66dd6da6683abc312575ec85d6150e081f7ed723))
* **platform:** SaaS billing L0 with idempotent invoices and credit notes (M60) ([79c4a38](https://github.com/jcafeitosa/GestiaPH/commit/79c4a38d0bca55bdb9154bd311d8b7c192f40283))
* **platform:** SaaS billing L0 with idempotent invoices and credit notes (M60) ([33fb5ff](https://github.com/jcafeitosa/GestiaPH/commit/33fb5ffd0c6cde4c80ba7f823e92606faf8ee6c4))
* **push:** push_subscription table, migration 0046, web-push 4.0.0 ([194feb2](https://github.com/jcafeitosa/GestiaPH/commit/194feb28e78b30e047d03516e2b0203700375604))
* **push:** renumber push_subscription to 0050 (when 1798001300000) ([fe455c2](https://github.com/jcafeitosa/GestiaPH/commit/fe455c2a919516582bf3cce1a61e2915d0f702fa))
* **push:** subscription routes and the Web Push (VAPID) provider ([#283](https://github.com/jcafeitosa/GestiaPH/issues/283)) ([07989ce](https://github.com/jcafeitosa/GestiaPH/commit/07989cecb67f817f885637309bb99b3c6defe9e8))
* **push:** web push subscription rules and provider seam (M65) ([049112a](https://github.com/jcafeitosa/GestiaPH/commit/049112ab29194d9779949d24e93e63928a1ef707))
* **rbac:** aplica decisões CEO 2026-12-10 (accountant, director, staff, operador) ([060468e](https://github.com/jcafeitosa/GestiaPH/commit/060468e173d210690fc559ed11272316455c977e))
* **rbac:** asignado de tareas, inscripción 2FA y usuarios de semilla ([16f192f](https://github.com/jcafeitosa/GestiaPH/commit/16f192fbab27d518a01ad3dc8027cfedd7fb4f9d))
* **rbac:** asignado en tareas, inscripción 2FA y usuarios de semilla ([ef56f1e](https://github.com/jcafeitosa/GestiaPH/commit/ef56f1eeed382f4d3d6779f75528f505a6121ac7))
* recording start policy, retention defaults, consent table and compose storage (slice 4) ([a24c413](https://github.com/jcafeitosa/GestiaPH/commit/a24c4131d8a09fb419bc856b39a3069e0b9fd6ec))
* resident intercom with unit membership, person link and LiveKit UI (slice 1c, G-LK) ([89bba79](https://github.com/jcafeitosa/GestiaPH/commit/89bba7980a1c6b281182ee373200c8a92bb29460))
* resident intercom, person link (0033) and LiveKit UI (slice 1c, G-LK) ([56fca90](https://github.com/jcafeitosa/GestiaPH/commit/56fca90ec5ba6c48d635df20daf286b5990bbe1c))
* **security:** per-user panic cooldown (M65 slice 11) ([0a64ea6](https://github.com/jcafeitosa/GestiaPH/commit/0a64ea66a9c414608b20355158ffcef17a4e3e44))
* **seed:** create platform owner from PLATFORM_OWNER_PASSWORD ([#606](https://github.com/jcafeitosa/GestiaPH/issues/606)) ([c90753a](https://github.com/jcafeitosa/GestiaPH/commit/c90753acefadb5ac282ce57283cfc4c5e99f5b4b))
* **seed:** seed de demonstração modular e idempotente ([#610](https://github.com/jcafeitosa/GestiaPH/issues/610)) ([1125d82](https://github.com/jcafeitosa/GestiaPH/commit/1125d8251837a2bc11466949ef7b485164fe5ac8))
* **sre:** claves maestras de documentos (M3/M72): env, compose, validación de arranque, gestión de secretos ([#278](https://github.com/jcafeitosa/GestiaPH/issues/278)) ([5f5d86b](https://github.com/jcafeitosa/GestiaPH/commit/5f5d86b9642caec4f34f78dc335416d4cab614ad))
* **tenant:** report membership link status on GET /v1/session/memberships ([#598](https://github.com/jcafeitosa/GestiaPH/issues/598)) ([6333a64](https://github.com/jcafeitosa/GestiaPH/commit/6333a642dd3f7f64245888269247d6016ff544a9))
* **walkie:** admin creates walkie channels (M65 slice 10) ([#181](https://github.com/jcafeitosa/GestiaPH/issues/181)) ([da69451](https://github.com/jcafeitosa/GestiaPH/commit/da694519a2f511938ca049d059b81c8fedec6a98))
* **web,marketing:** glass surfaces, plans section and public login backdrop ([5efa56d](https://github.com/jcafeitosa/GestiaPH/commit/5efa56d226c342286b3aceae3641570cd359fa76))
* **web:** /plataforma billing page for M60 (invoices, MRR, credit notes) ([#171](https://github.com/jcafeitosa/GestiaPH/issues/171)) ([d2a2925](https://github.com/jcafeitosa/GestiaPH/commit/d2a292575be1a515a7be5ba172b4ede47ea9d4ea))
* **web:** /plataforma clients page for M59 (L0) ([#170](https://github.com/jcafeitosa/GestiaPH/issues/170)) ([5581423](https://github.com/jcafeitosa/GestiaPH/commit/5581423acbf877548c5e16852dcd8f7aa2c4bab4))
* **web:** /plataforma onboarding page for M62 ([#175](https://github.com/jcafeitosa/GestiaPH/issues/175)) ([f9d715b](https://github.com/jcafeitosa/GestiaPH/commit/f9d715bdc0bf0cd6808fb74e85d342e1b8c686e7))
* **web:** /plataforma operations page for M63 ([#177](https://github.com/jcafeitosa/GestiaPH/issues/177)) ([4c72099](https://github.com/jcafeitosa/GestiaPH/commit/4c7209985c9a742f7ed2f5055c22888146a62804))
* **web:** /plataforma sales pipeline for M61 ([#173](https://github.com/jcafeitosa/GestiaPH/issues/173)) ([189e624](https://github.com/jcafeitosa/GestiaPH/commit/189e624ceb193f1c82e608720d5252ddaaa0190b))
* **web:** admin dashboard pilot on shadcn dashboard-01 ([cc3ae70](https://github.com/jcafeitosa/GestiaPH/commit/cc3ae70de16d61997b5b70a7910e84b2232e9723))
* **web:** códigos de respaldo del MFA y regeneración en seguridad ([#608](https://github.com/jcafeitosa/GestiaPH/issues/608)) ([46136e7](https://github.com/jcafeitosa/GestiaPH/commit/46136e7686e38ede0a0bf4d2c254ded48f2f4cfe))
* **web:** desafío MFA con input-otp tras el inicio de sesión ([#602](https://github.com/jcafeitosa/GestiaPH/issues/602)) ([ed529cb](https://github.com/jcafeitosa/GestiaPH/commit/ed529cbc14217fdbb0dec86b12ac4e28c8a7c5ad))
* **web:** Inter and Space Grotesk fonts, glow and grid tokens ([d26becc](https://github.com/jcafeitosa/GestiaPH/commit/d26beccf56b29789f91adc4d3aabf06bff680285))
* **web:** login theme icon on main's theme hook ([0cbac0e](https://github.com/jcafeitosa/GestiaPH/commit/0cbac0eedfc4c616955bc9936675ae50176e27b8))
* **web:** login-04 e signup-04 em layout de duas colunas com login social condicionado ([#521](https://github.com/jcafeitosa/GestiaPH/issues/521)) ([2125c0a](https://github.com/jcafeitosa/GestiaPH/commit/2125c0a3f7fa5c0d04df839a50667350142079cc))
* **web:** primeira fatia das páginas de agentes (dados mock) ([#591](https://github.com/jcafeitosa/GestiaPH/issues/591)) ([e5f0194](https://github.com/jcafeitosa/GestiaPH/commit/e5f0194d656d9419cb58868c3e20e5ee0e54e3a7))
* **web:** recuperar contraseña en layout de duas colunas ([#599](https://github.com/jcafeitosa/GestiaPH/issues/599)) ([b74382d](https://github.com/jcafeitosa/GestiaPH/commit/b74382d7a5bf648f29b187d9f5f922e76c493a0d))
* **web:** reservations KPIs on shadcn section cards ([#272](https://github.com/jcafeitosa/GestiaPH/issues/272)) ([0185cba](https://github.com/jcafeitosa/GestiaPH/commit/0185cba01acf50375d41f5cd9184487e5541f84e))
* **web:** restablecer contraseña en layout de duas colunas ([#601](https://github.com/jcafeitosa/GestiaPH/issues/601)) ([af082ba](https://github.com/jcafeitosa/GestiaPH/commit/af082baaf543ee104e81332d4209d55d8681eddc))
* **web:** show support references for generic API errors ([#639](https://github.com/jcafeitosa/GestiaPH/issues/639)) ([8061337](https://github.com/jcafeitosa/GestiaPH/commit/806133790df60227b99193abeb2cb19015e3ec11))
* **web:** single icon theme toggle in the dashboard header ([e94f342](https://github.com/jcafeitosa/GestiaPH/commit/e94f342c8367f2ccb4af416e14e790f885a1c521))
* **web:** trend badge on section cards; migrate porteria KPIs ([63afa95](https://github.com/jcafeitosa/GestiaPH/commit/63afa9508b471aafb3ccb5659c0129a37127f831))
* **web:** validar leituras da API com contratos zod na borda ([#477](https://github.com/jcafeitosa/GestiaPH/issues/477)) ([711832d](https://github.com/jcafeitosa/GestiaPH/commit/711832d5032bb0d1d7a31e1e3d9a789a93545091))
* **web:** wizard de configuración de copropiedad (M67 S4) ([#162](https://github.com/jcafeitosa/GestiaPH/issues/162)) ([d907757](https://github.com/jcafeitosa/GestiaPH/commit/d9077577a3a87811dff8a3bb4f0f6493090f29a6))
* **wifi:** event credentials from reservations and portal banner (M70, migration 0069) ([#284](https://github.com/jcafeitosa/GestiaPH/issues/284)) ([c891bae](https://github.com/jcafeitosa/GestiaPH/commit/c891baeabe00eeea906a9efe7a408f2a23e44bdb))
* **wifi:** per-NAS keys, scoped RADIUS identity and rate limit (M70 slice 2b) ([#189](https://github.com/jcafeitosa/GestiaPH/issues/189)) ([75a89b2](https://github.com/jcafeitosa/GestiaPH/commit/75a89b25996d6e27fe8941f57503fd1982f8fc8c))
* **wifi:** RADIUS rlm_rest authorize endpoint for resident credentials (M70 slice 2) ([#188](https://github.com/jcafeitosa/GestiaPH/issues/188)) ([f49f404](https://github.com/jcafeitosa/GestiaPH/commit/f49f40414419861e14575b2e96566e9eecb16a25))
* **wifi:** resident hotspot credentials and daily guest password (M70 slice 1) ([#179](https://github.com/jcafeitosa/GestiaPH/issues/179)) ([2738c44](https://github.com/jcafeitosa/GestiaPH/commit/2738c4419a929d86490969af3a056666f3204e78))
* **workforce:** M52 núcleo de personal (migración 0101) ([#228](https://github.com/jcafeitosa/GestiaPH/issues/228)) ([3e99f64](https://github.com/jcafeitosa/GestiaPH/commit/3e99f64258807767daeb22e98d1dafffc2ca1cb1))
* **workforce:** provision and backfill the M52 staff catalog for real tenants ([#686](https://github.com/jcafeitosa/GestiaPH/issues/686)) ([d7507d2](https://github.com/jcafeitosa/GestiaPH/commit/d7507d2ab5ed181d8b35cdfdf3ad62d556da415e))


### Bug Fixes

* **access:** snake_case error codes for door unlock (main red after M12) ([#486](https://github.com/jcafeitosa/GestiaPH/issues/486)) ([516e540](https://github.com/jcafeitosa/GestiaPH/commit/516e540bead49c68f10e1a9a052f28ac37e22dee))
* **api:** fraud routes check the role before opening a database transaction ([#621](https://github.com/jcafeitosa/GestiaPH/issues/621)) ([76bb0f4](https://github.com/jcafeitosa/GestiaPH/commit/76bb0f4edcb60cbbbec7bf7a5c75185151d643f0))
* **api:** install contracts workspace in API image ([ecd82df](https://github.com/jcafeitosa/GestiaPH/commit/ecd82df1cb85d5ca02afde9fb4998824bb06172a))
* **api:** read country from the coproperty instead of the literal CO ([#620](https://github.com/jcafeitosa/GestiaPH/issues/620)) ([bfb5b4f](https://github.com/jcafeitosa/GestiaPH/commit/bfb5b4ff48e43cd824b9be9c535c8cb9d7e854a5))
* **api:** restart the fixtures sequences past the seeded rows ([7b12735](https://github.com/jcafeitosa/GestiaPH/commit/7b12735bf186a194f128a167b7848a6901342085))
* **api:** restore billing import header after conflict resolution ([95bdd4c](https://github.com/jcafeitosa/GestiaPH/commit/95bdd4c48cd1c40b1f3444e343681ce7cd6545cd))
* **api:** richer dev seed fixtures and safe fixture sequence reset (ported from [#81](https://github.com/jcafeitosa/GestiaPH/issues/81)) ([130c478](https://github.com/jcafeitosa/GestiaPH/commit/130c4783bf78947ae59bdc245f3acab4f1c51aa0))
* **api:** rotas de rendición e consejo param de servir fixtures (501 até M32) ([#619](https://github.com/jcafeitosa/GestiaPH/issues/619)) ([e724444](https://github.com/jcafeitosa/GestiaPH/commit/e7244446e38119a10050394e1817ce0c710977e8))
* **api:** type fixtureSequenceCounts keys ([2e2f129](https://github.com/jcafeitosa/GestiaPH/commit/2e2f129fa2b6e9d789318a34f0e755f3ab8c326d))
* **compose:** do not require LiveKit keys at config parse ([92ffc3b](https://github.com/jcafeitosa/GestiaPH/commit/92ffc3b1676a19820c59ce2ff4b1d477f88742bf))
* **db:** 0084 snapshot matches the schema (coproperty_management policies, reservation.unit_id text) ([#479](https://github.com/jcafeitosa/GestiaPH/issues/479)) ([1f61dbe](https://github.com/jcafeitosa/GestiaPH/commit/1f61dbe2126d3649429c2a883bf5f18138ce4d52))
* **db:** append 0033 journal entry after main's latest when ([1def168](https://github.com/jcafeitosa/GestiaPH/commit/1def1684a171f6fc9505f7564b3ed06c60fd1409))
* **db:** create the owner and its SET membership before migrations, run CI as the owner ([4e222d1](https://github.com/jcafeitosa/GestiaPH/commit/4e222d1fd76d561de692e3b1c6cb3046ebf11a00))
* **db:** force RLS and grant app role on recording_consent (G-TENANT, 0034) ([727e86c](https://github.com/jcafeitosa/GestiaPH/commit/727e86c94d255ecd8947c4fd64476091582cad2c))
* **db:** journal 0031 after main's latest entries ([bc2acde](https://github.com/jcafeitosa/GestiaPH/commit/bc2acded6542af321565a18a4ec526817d72ff90))
* **db:** journal entry for 0029 after main's latest when ([889add2](https://github.com/jcafeitosa/GestiaPH/commit/889add276984da502011e7f0e11bd0863921e841))
* **db:** journal entry for 0031 after main's latest when ([0234753](https://github.com/jcafeitosa/GestiaPH/commit/0234753716e85a9ba2418d6769a2dd8ed7dc43c1))
* **db:** journal idx for 0034 matches file number ([ed4e406](https://github.com/jcafeitosa/GestiaPH/commit/ed4e406adaefcb0bb3d6bfe45b9cc4bc98111d64))
* **db:** keep only walkie_channel statements in migration 0038 ([a09aa26](https://github.com/jcafeitosa/GestiaPH/commit/a09aa26be1c47e7f4f8a5b9c1dae5b242e653d17))
* **db:** keep the drizzle migration journal monotonic ([e54986d](https://github.com/jcafeitosa/GestiaPH/commit/e54986d501a6626222f1be56feb3a9fc53b57d0b))
* **db:** keep the drizzle migration journal monotonic ([e7be192](https://github.com/jcafeitosa/GestiaPH/commit/e7be192a0d644e02b1c97c4aac76c81163aa7654))
* **db:** owner bootstrap before migrations; CI runs as the non-superuser owner ([1b992b5](https://github.com/jcafeitosa/GestiaPH/commit/1b992b55316138c1c242463f89eae2525636abcf))
* **db:** put 0029 last in journal with when after 0032 ([52b39c5](https://github.com/jcafeitosa/GestiaPH/commit/52b39c5c262236d3864d6825a5e400d611185e80))
* **db:** re-parent 0040 snapshot and gate drizzle-kit check ([3c394e1](https://github.com/jcafeitosa/GestiaPH/commit/3c394e111576a2be3783bff85bd69c66b3bd2114))
* **db:** re-parent 0040 snapshot onto 0038 and gate drizzle-kit check ([81328fe](https://github.com/jcafeitosa/GestiaPH/commit/81328fe379ef4824bc83762a8f8ef8eab7e248b7))
* **db:** reconcile journal 0029 before 0032 with monotonic when ([0cce12a](https://github.com/jcafeitosa/GestiaPH/commit/0cce12a2184b14807f9afe338acbd9513dddbe14))
* **db:** regenerate 0042 snapshot and guard migration drift ([9573081](https://github.com/jcafeitosa/GestiaPH/commit/95730817ddc06060589263d6073cb902434d494e))
* **db:** regenerate 0042 snapshot on 0040 and add drift guard ([755d503](https://github.com/jcafeitosa/GestiaPH/commit/755d503399f65bd2a198ec4282cd45a4e5fe20cb))
* **db:** regenerate 0093 snapshot from 0092 + approval_consumption; drift guard fails on crash ([#507](https://github.com/jcafeitosa/GestiaPH/issues/507)) ([12c19e8](https://github.com/jcafeitosa/GestiaPH/commit/12c19e8ca187f5a75a1e241314bd7f8e36d88b83))
* **db:** run API as gestiaph_owner and refuse superuser/BYPASSRLS roles in production ([#211](https://github.com/jcafeitosa/GestiaPH/issues/211)) ([45085d9](https://github.com/jcafeitosa/GestiaPH/commit/45085d95de6519a941a3a1e6277a225b2d4b4a81))
* **db:** unique when for 0029 journal entry ([d7fdd61](https://github.com/jcafeitosa/GestiaPH/commit/d7fdd6151d61638a7275dbefb6d7036fd3171eeb))
* **edge:** 0089 journal entry after main merge; owner-scoped test fixtures ([9e4f9e0](https://github.com/jcafeitosa/GestiaPH/commit/9e4f9e0afab854c5009eba26134fd71113b8a466))
* **events:** replace forEach with for loop in pii-guard (biome useIterableCallbackReturn) ([de4ab35](https://github.com/jcafeitosa/GestiaPH/commit/de4ab3522550371661733faa8330467e465fd588))
* **infra:** TLS healthcheck for the MQTT broker and mqtts URL ([bb1239a](https://github.com/jcafeitosa/GestiaPH/commit/bb1239a797ff2262ac83d44bdb5738282865ee7b))
* **infra:** TLS healthcheck for the MQTT broker and mqtts URL in env ([e3535c3](https://github.com/jcafeitosa/GestiaPH/commit/e3535c3009bbd0f40a9a8753bf9e6321fc7590d6))
* **livekit:** gate assembly tokens on existence and active unit ([#202](https://github.com/jcafeitosa/GestiaPH/issues/202)) ([c819c31](https://github.com/jcafeitosa/GestiaPH/commit/c819c31fecc3b34111f828ebe639f4625c435cac))
* **livekit:** require prior recording consent for intercom ([19d25c5](https://github.com/jcafeitosa/GestiaPH/commit/19d25c58ae4f44022d15146495918aecf3155959))
* **livekit:** require prior recording consent for intercom recordings ([02c6c42](https://github.com/jcafeitosa/GestiaPH/commit/02c6c42b9cac9f465532f7cf261dddceab846c68))
* **livekit:** timeout on LiveKit calls and signed webhook route ([#227](https://github.com/jcafeitosa/GestiaPH/issues/227)) ([c8d477b](https://github.com/jcafeitosa/GestiaPH/commit/c8d477bfd6b8fbe6207edcc01969c000f6fa6138))
* **livekit:** upload recordings to S3 and reach LiveKit in-network for server calls ([#176](https://github.com/jcafeitosa/GestiaPH/issues/176)) ([052ddab](https://github.com/jcafeitosa/GestiaPH/commit/052ddab03afa80f543e19a9d2b6cd260e8f4c15c))
* **marketing:** drop localhost defaults and fail production builds without origins ([#476](https://github.com/jcafeitosa/GestiaPH/issues/476)) ([431e122](https://github.com/jcafeitosa/GestiaPH/commit/431e1221ac38ac4ebfe6569aeaa377d4bb08f12d))
* **marketing:** header and hero layout at 768-1280, shared font and glow tokens ([e8af78b](https://github.com/jcafeitosa/GestiaPH/commit/e8af78bd844adeaec466fa730a37fb44ebfaab26))
* **marketing:** header and hero layout at 768-1280, shared font and glow tokens ([af75144](https://github.com/jcafeitosa/GestiaPH/commit/af75144f18b91211ce966319246251fb6182f507))
* **marketing:** index legal pages and mark the text as provisional ([#582](https://github.com/jcafeitosa/GestiaPH/issues/582)) ([a31daf7](https://github.com/jcafeitosa/GestiaPH/commit/a31daf72b4b50f0e81b86be0d59f6f487d4a2bce))
* **marketing:** replace unsafe-inline CSP with build hashes [skip ci] ([#650](https://github.com/jcafeitosa/GestiaPH/issues/650)) ([103cdb1](https://github.com/jcafeitosa/GestiaPH/commit/103cdb11490103d6af529fb1315ad55220ae7918))
* **marketing:** send consent_version only in pilot form ([#499](https://github.com/jcafeitosa/GestiaPH/issues/499)) ([154430e](https://github.com/jcafeitosa/GestiaPH/commit/154430e0c3c7b9e298ea17a680f53a528adece65))
* **marketing:** show the stored consent text for pilot-provisional-1 ([#501](https://github.com/jcafeitosa/GestiaPH/issues/501)) ([6f70c4d](https://github.com/jcafeitosa/GestiaPH/commit/6f70c4df93da5a86b1ae8776cdd1a31a588c34e8))
* **onb1:** P2-2/P2-3/P2-4 in tenant shell (relational lead link, name validation, savepoint errors) ([#524](https://github.com/jcafeitosa/GestiaPH/issues/524)) ([d38e985](https://github.com/jcafeitosa/GestiaPH/commit/d38e9852fac00d87d1814e36ba62f3b345be6ced))
* **openapi:** schemas for Wi-Fi NAS routes, per-NAS RADIUS; unblock main ([#264](https://github.com/jcafeitosa/GestiaPH/issues/264)) ([0616fb5](https://github.com/jcafeitosa/GestiaPH/commit/0616fb586c9f7f2990fe98e8acbf78c4061f9412))
* **ops:** browser-egress logs to a writable volume ([#627](https://github.com/jcafeitosa/GestiaPH/issues/627)) ([9d94ec7](https://github.com/jcafeitosa/GestiaPH/commit/9d94ec71da4c5aaa438c15c5417097ac045826e7))
* **ops:** rotate both browser egress logs ([#668](https://github.com/jcafeitosa/GestiaPH/issues/668)) ([6c43600](https://github.com/jcafeitosa/GestiaPH/commit/6c43600e6d8ec63d2d43950931019e2ffcc9b0b3))
* **platform:** enforce append-only status history for every role (M59) ([74b59c7](https://github.com/jcafeitosa/GestiaPH/commit/74b59c7dc5be01fdb3d958ba89ea0ae4e3b9b1c2))
* **platform:** M63 job retry ordering by requested_at; lint and repeatable test ([abce602](https://github.com/jcafeitosa/GestiaPH/commit/abce6029232f4bda69c2dbef0d6327f4b0192d97))
* **rls:** administradora não cria vínculo com copropiedade alheia (P0, QA [#229](https://github.com/jcafeitosa/GestiaPH/issues/229)) ([#241](https://github.com/jcafeitosa/GestiaPH/issues/241)) ([4a8581a](https://github.com/jcafeitosa/GestiaPH/commit/4a8581aa613779d2d325272970a8d4f65c1c6296))
* **rls:** derive management-company scope from an ACTIVE link; lock membership and root writes (0092) ([#277](https://github.com/jcafeitosa/GestiaPH/issues/277)) ([bd32250](https://github.com/jcafeitosa/GestiaPH/commit/bd3225049aeca69344098b8174c4050899e9c61e))
* **scripts:** drop check-then-use on file type in drift guard (CodeQL) ([032ca05](https://github.com/jcafeitosa/GestiaPH/commit/032ca05bfad69c870434979216325ef89b32d6c3))
* **scripts:** read the migrations tree without a stat-then-read window ([985e13a](https://github.com/jcafeitosa/GestiaPH/commit/985e13a1e30b40ec9469f7fa543c4be6358d459b))
* **tenant:** API connects as a login role with no path to the table owner (P0 G-TENANT) ([#496](https://github.com/jcafeitosa/GestiaPH/issues/496)) ([1ed15eb](https://github.com/jcafeitosa/GestiaPH/commit/1ed15eb2f724081e2edc71ebd959712b15704680))
* **tenant:** API runtime connects as gestiaph_api, not the owner ([#498](https://github.com/jcafeitosa/GestiaPH/issues/498)) ([5a1dd0c](https://github.com/jcafeitosa/GestiaPH/commit/5a1dd0c4f41b214d27372c36c034aef2c94e90e8))
* **tenant:** DATABASE_URL is the gestiaph_api login, migrations use MIGRATE_DATABASE_URL ([#500](https://github.com/jcafeitosa/GestiaPH/issues/500)) ([8d9152e](https://github.com/jcafeitosa/GestiaPH/commit/8d9152ed7b09e1fbaa39c9b4bd43075e5f26cc3f))
* **web:** accountant lands in consejo, not documentos ([#612](https://github.com/jcafeitosa/GestiaPH/issues/612)) ([#624](https://github.com/jcafeitosa/GestiaPH/issues/624)) ([34c21c8](https://github.com/jcafeitosa/GestiaPH/commit/34c21c88eab9f32462146d1e42b9874fc3f9ef94))
* **web:** códigos de respaldo sin normalizar mayúsculas ni guiones ([#630](https://github.com/jcafeitosa/GestiaPH/issues/630)) ([a977c50](https://github.com/jcafeitosa/GestiaPH/commit/a977c505ae39cb4c5a384cbe71246353caa07d32))
* **web:** move theme bootstrap to an external script for strict CSP ([#618](https://github.com/jcafeitosa/GestiaPH/issues/618)) ([1c6717e](https://github.com/jcafeitosa/GestiaPH/commit/1c6717e5731c877a41df0a572a62dfd1a97d4db6))
* **web:** offer casa as a unit type in the units screen ([#163](https://github.com/jcafeitosa/GestiaPH/issues/163)) ([e946006](https://github.com/jcafeitosa/GestiaPH/commit/e94600650b15d6963ac55e285451874067868f9e))
* **web:** permisos de UI según decisiones CEO 2026-12-10 (smoke por papel) ([#140](https://github.com/jcafeitosa/GestiaPH/issues/140)) ([5f5676a](https://github.com/jcafeitosa/GestiaPH/commit/5f5676a67eb5c7f2111feac9b41e090acd48893d))
* **web:** remove example values and prefilled numbers from forms ([#622](https://github.com/jcafeitosa/GestiaPH/issues/622)) ([ea89ea0](https://github.com/jcafeitosa/GestiaPH/commit/ea89ea078a2e7d0f4d8149f422573a7affc9fc56))
* **web:** store system theme as absent key to match marketing ([53d25d5](https://github.com/jcafeitosa/GestiaPH/commit/53d25d5be8edfdd6156e6f420bf3cc4d0009ba9e))
* **wifi:** use per-NAS RADIUS auth contract ([#641](https://github.com/jcafeitosa/GestiaPH/issues/641)) ([40fae69](https://github.com/jcafeitosa/GestiaPH/commit/40fae69ff93a4e33a7651792d7aece4ef660c2f9))

## [0.3.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.2.1...v0.3.0) (2026-12-10)


### Features

* **api:** coefficient versions with immutable publication (RN-3) ([fa2b7ab](https://github.com/jcafeitosa/GestiaPH/commit/fa2b7ab244c2f0b849ba0fb88bbce1b12f295cda))
* **api:** director and consejo read scope for directorio (DC-2) ([3846f6c](https://github.com/jcafeitosa/GestiaPH/commit/3846f6c516c8252c9915622d16bdd3d4ac583bd8))
* **api:** event store on Postgres (ADR-024) ([f4626c5](https://github.com/jcafeitosa/GestiaPH/commit/f4626c577ef6ebc194bb2feb135cf87b6d5e371a))
* **api:** G-TENANT real-Postgres RLS tests and CI tenant job (E0.2) ([1a3804f](https://github.com/jcafeitosa/GestiaPH/commit/1a3804fdd30dabf73799631224f323d5d2275c8d))
* **api:** M1 CSV unit import, all-or-nothing with per-row 422 report (RN-5) ([072f25f](https://github.com/jcafeitosa/GestiaPH/commit/072f25fcd746b9588ef4eb3dc7f87e5ec8e1c9c3))
* **api:** M1 directorio units and persons endpoints (admin_ph, RLS, duplicate 409) ([f7ecb8c](https://github.com/jcafeitosa/GestiaPH/commit/f7ecb8cf4796df142fa48e76bc37500140847667))
* **api:** M1 PATCH /v1/units/:id (admin_ph, tenant-scoped, duplicate 409) ([1b0c4e3](https://github.com/jcafeitosa/GestiaPH/commit/1b0c4e34573d5dfcd024aa5cb58d86e7b903b603))
* **api:** M1-1 directorio schema with RLS and composite tenant keys ([516b594](https://github.com/jcafeitosa/GestiaPH/commit/516b5948d6ee4058c49a284e13a75ec3e9205d6e))
* **api:** per-request tenant transaction with SET LOCAL RLS ([bbddf33](https://github.com/jcafeitosa/GestiaPH/commit/bbddf33c995c74ca65bc371a4aaf2d669eefc420))
* **api:** persist M36 approvals in Postgres with serialized closing ([e8a695e](https://github.com/jcafeitosa/GestiaPH/commit/e8a695e6fdc462f62d49c5610df8802f645ca51a))
* **api:** persist M36 approvals; docs hygiene and status drift fixes ([bbd94c5](https://github.com/jcafeitosa/GestiaPH/commit/bbd94c5e229d7bcd612173094fadbc4ea21ab2d7))
* **api:** platform support sessions with audit; fix RLS empty-GUC cast ([6f873ae](https://github.com/jcafeitosa/GestiaPH/commit/6f873ae1824e4f01c95d874db63be4ab11bed283))
* **api:** require e-mail verification before sign-in (D-3) ([59e4c37](https://github.com/jcafeitosa/GestiaPH/commit/59e4c37e7c9e6ddb03b1c05bf97511d3492f1bfc))
* **api:** tenant-scoped operations tables and approval vote dedup ([2d2b197](https://github.com/jcafeitosa/GestiaPH/commit/2d2b1970b76f75d7806f636c2337e3560da2c4e9))
* **directorio:** reject coefficient versions whose sum is not exactly 100 at publish (RN-2, provisional: no tolerance, Q-2 pending) ([d364f4e](https://github.com/jcafeitosa/GestiaPH/commit/d364f4ed90fcc79652da45d1ecafd315846feea5))
* **m2:** membership invitations and append-only access audit (T-6, T-7) ([da9b65a](https://github.com/jcafeitosa/GestiaPH/commit/da9b65a1d85fa4176c52204a962250c960b71dc4))


### Bug Fixes

* **api:** fail closed on dev auth, CORS origin, DB test guard, email provider ([56ad6cc](https://github.com/jcafeitosa/GestiaPH/commit/56ad6cc18c65f97413458017b859ac5c16c78fd2))
* **api:** harden directorio DB, event store and Wompi event RLS ([eb7e6bc](https://github.com/jcafeitosa/GestiaPH/commit/eb7e6bce97bec1574454b26780b144af7e0d6d13))
* **api:** openbot portal module allowlist ([b14b024](https://github.com/jcafeitosa/GestiaPH/commit/b14b024e455734833aa128deba670a08fb89d2b3))
* **api:** payments, agent endpoints and operations routing ([0a207da](https://github.com/jcafeitosa/GestiaPH/commit/0a207da239546e9468fca4d50bd1f8c9120c3407))
* **config:** require API_PUBLIC_URL at production boot ([9950a95](https://github.com/jcafeitosa/GestiaPH/commit/9950a95783486fdd568ecfe39c2cb5bd5832d53b))
* **m2:** guard invitation state transitions; expired invitations return 410 ([4723128](https://github.com/jcafeitosa/GestiaPH/commit/4723128b475a06d03dc7ebdfc097b31dfc419b2e))
* **mqtt:** deny anonymous access; per-coproperty ACL (LF-40) ([f74f9b2](https://github.com/jcafeitosa/GestiaPH/commit/f74f9b268ef1d404921e3202e1d56317253c15b5))
* **security:** RLS gap, session revocation, fail-closed dev/in-memory surfaces ([2dbfea5](https://github.com/jcafeitosa/GestiaPH/commit/2dbfea549b0e6ad67f42499c7fafc1fce300011b))
* **web:** production auth gate, error boundary and es-CO copy ([eb70cf1](https://github.com/jcafeitosa/GestiaPH/commit/eb70cf1e28eda1acff70164512a7704b36a1d972))
* **wompi:** persist verified webhook events idempotently (LF-41) ([2392002](https://github.com/jcafeitosa/GestiaPH/commit/239200295ba3258d337c12412b982d25d520ecdc))

## [0.2.1](https://github.com/jcafeitosa/GestiaPH/compare/v0.2.0...v0.2.1) (2026-12-09)


### Bug Fixes

* **api:** remove hardcoded secrets and default credentials ([#38](https://github.com/jcafeitosa/GestiaPH/issues/38)) ([e1ad3f9](https://github.com/jcafeitosa/GestiaPH/commit/e1ad3f927b82cb79b49fa0ff0d85a688ec340b23))
* **compose:** pass auth env vars to api service ([#40](https://github.com/jcafeitosa/GestiaPH/issues/40)) ([11fc22e](https://github.com/jcafeitosa/GestiaPH/commit/11fc22e5bbfb38b2b646e4e2624fc4cd44e5f2a4))
* externalize product domain and per-run CI database password ([#41](https://github.com/jcafeitosa/GestiaPH/issues/41)) ([e7296de](https://github.com/jcafeitosa/GestiaPH/commit/e7296de1371d89dbd7e58bc0ad25227fcfe31e2a))

## [0.2.0](https://github.com/jcafeitosa/GestiaPH/compare/v0.1.0...v0.2.0) (2026-12-08)


### Features

* **api,web:** migrate auth to Better Auth with Drizzle ([cc84723](https://github.com/jcafeitosa/GestiaPH/commit/cc84723d77daabc5b145c1c406092f5b7878d412))
* **api:** add tenant RLS context routes and guard tests ([083ba35](https://github.com/jcafeitosa/GestiaPH/commit/083ba35ee18296939b0137960323f508e8383b3c))
* **api:** add Wompi payment routes and webhook checks ([500cbca](https://github.com/jcafeitosa/GestiaPH/commit/500cbca6c76768db1d596c183e9efdc76221bede))
* **api:** enforce tenant RLS with user/tenant transactions ([93e7c2f](https://github.com/jcafeitosa/GestiaPH/commit/93e7c2f8f2bc997996e58913c9718941dda19879))
* **api:** validate active coproperty body with contracts zod schema ([6e4bed2](https://github.com/jcafeitosa/GestiaPH/commit/6e4bed25b071072d41bef95ecdf57de5a9e1641b))


### Bug Fixes

* **api:** complete app entry, auth and tenant guard for build ([2ab612b](https://github.com/jcafeitosa/GestiaPH/commit/2ab612bf9801d8bc319a6faecb1968cdbaacf8cb))
* **api:** complete tenant store, errors and env hunks for build ([e4cb7d2](https://github.com/jcafeitosa/GestiaPH/commit/e4cb7d23812d7d0812959258d7bc20ac4663b5ea))
* **db:** drop duplicate FKs from tenant RLS migration ([b8e767a](https://github.com/jcafeitosa/GestiaPH/commit/b8e767a2f99b7106f2a78104f95db20b094e5dc3))
* versionar template brain sem ignorar docs/templates/brain ([a9f4f5f](https://github.com/jcafeitosa/GestiaPH/commit/a9f4f5f1728943c833fb10c3e81301514072f5bc))

## [Unreleased]

### Changed

- Marca y repositorio **GestiaPH**; paquetes `@gestiaph/*`, imágenes `gestiaph-api` / `gestiaph-web`, issues `GPH-*`.
- Política de naming: codinome **MyCondo** retirado; tabla canónica en `docs/product/marca-gestiaph.md`.

### Added

- `docs/product/marca-gestiaph.md`.

- Mercado inicial Colombia: `docs/product/mercado-inicial-colombia.md` y glossario es-CO.
- Catálogo de stacks, SOP de versões latest e docs oficiais para agentes (`docs/engineering/stack-catalog.md`).
- Repositório inicial: monorepo conteinerizado, Graphify, OpenKnowledge, CI, Renovate e Release Please.

### Changed

- Imagens Compose/Dockerfile alinhadas a tags `alpine` / `latest` conforme catálogo.
