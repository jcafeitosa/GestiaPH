# Goal: varrer continuamente identificando e corrigindo bugs, CVEs e outras falhas, erros e warns

## Objective

Continuously sweep the GestiaPH codebase to identify and fix:
- Bugs and runtime errors
- CVEs and security vulnerabilities
- Warnings and deprecations
- Code quality issues
- Dead code and orphan files
- Documentation hygiene issues
- Migration journal drifts
- Graphify index staleness

## Deliverables

1. **Regular verification runs** - Run `bun run verify` and analyze failures
2. **Bug hunting** - Identify and fix runtime bugs with evidence
3. **Security scanning** - Check for CVEs, secrets, and security issues
4. **Code hygiene** - Remove dead code, orphan files, fix documentation
5. **Dependency updates** - Verify and update packages to latest stable
6. **Type checking** - Ensure typecheck passes
7. **Build verification** - Ensure builds complete successfully

## Success Criteria

- `bun run docs:check` passes (already achieved: ok)
- `bun run typecheck:web` passes
- `bun run build:web` passes
- No critical security warnings
- Migration journal and drift checks pass
- Graphify index is current

## Active Work

Currently focused on: Documentation hygiene - removing orphan files that break `docs:check`.

Completed: Removed 2 orphan doc files (limpeza-backlog-2026-12-16.md, 2026-12-16-ciso-imagens-ci.md). docs:check now passes.

## Next Steps

Continue sweeping to identify and fix:
1. API test failures (937 failures in M52/M69 modules - pre-existing, not blocking docs check)
2. Any new orphan files or dead code
3. Security issues and CVEs
4. Build and type errors
5. Migration queue and drift issues