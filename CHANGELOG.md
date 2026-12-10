# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
