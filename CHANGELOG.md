# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
