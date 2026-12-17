# GitHub URL Resources Guide - GestiaPH

## Category 3: Browser-Based Editors and Runtime Environments

## 🌐 Opening GestiaPH in Browser-Based Editors

Since GestiaPH is a **private multi-tenant repository**, not all third-party tools will work. This guide focuses on what works with private repositories.

---

## 3.1 ✅ GitHub.dev (Recommended)

### Syntax
```
github.dev/jorgecafeitosa/GestiaPH
```
or simply click the `.` (dot) on any GitHub file URL.

### What It Does
Opens the repository in the **official VS Code editor within the browser**.

### Features That Work
- ✅ Read files
- ✅ Edit files
- ✅ Add/commit changes (no terminal)
- ✅ Create new files
- ✅ Navigate between branches

### Features That Don't Work
- ❌ **No terminal** - cannot run `bun`, `git`, or any commands
- ❌ No debugger integration
- ❌ Limited extension support

### When to Use
- Quick file edits without cloning
- Reviewing code changes
- Adding small fixes/documentation
- **Not for**: Running the app, debugging, terminal operations

### Example - GestiaPH
```
github.dev/jorgecafeitosa/GestiaPH
# or specific file:
github.dev/jorgecafeitosa/GestiaPH/blob/main/apps/api/src/db/schema.ts
```

### Notes for GestiaPH (Private Repo)
- **Requires login** with GitHub account that has access
- **Works** since it's official GitHub feature
- **Best for**: Quick edits, not full development workflow

---

## 3.2 ✅ GitHub1s (Read-Only, Fast)

### Syntax
```
github1s.com/jorgecafeitosa/GestiaPH
```

### What It Does
Opens a **ultra-fast VS Code interface** for **reading only**.

### Features That Work
- ✅ Very fast loading
- ✅ Read files
- ✅ Navigate project structure
- ✅ Search within repository
- ✅ Open in new tab

### Features That Don't Work
- ❌ **No editing** - read-only only
- ❌ No file creation
- ❌ No commits
- ❌ No terminal

### When to Use
- Quickly browsing code structure
- Reading specific files/functions
- Sharing code links without edit permissions
- **Not for**: Any modification

### Example - GestiaPH
```
github1s.com/jorgecafeitosa/GestiaPH
# Or specific path:
github1s.com/jorgecafeitosa/GestiaPH/tree/main/apps/api
```

### Notes for GestiaPH (Private Repo)
- **Works** with private repos (opens login prompt if needed)
- **Best for**: Sharing code links, quick browsing
- **Not for**: Any development work

---

## 3.3 ⚠️ GitHubBox (CodeSandbox)

### Syntax
```
githubbox.com/jorgecafeitosa/GestiaPH
```

### What It Does
Opens the repository in **CodeSandbox** - a browser-based IDE.

### Features That Work
- ✅ Full IDE in browser
- ✅ Can run web applications
- ✅ Terminal available (limited)
- ✅ Node.js environment

### Features That Don't Work
- ⚠️ **May have issues** with native dependencies
- ⚠️ Configuration may be needed for `packages/`
- ⚠️ May not work with all `bun` specific features
- ⚠️ **Private repo access** may require additional setup

### When to Use
- Testing web applications in browser
- Quick prototyping
- **Not for**: Full GestiaPH development (Node.js specific issues)

### Example - GestiaPH
```
githubbox.com/jorgecafeitosa/GestiaPH
# Or with branch:
githubbox.com/jorgecafeitosa/GestiaPH/tree/feat/migration-0154-renum
```

### Notes for GestiaPH (Private Repo)
- **Tested** may require OAuth authorization
- **Dependencies** (`node_modules`, `bun`) may not compile correctly
- **Recommendation**: Use `github.dev` or local development instead

---

## 3.4 ⚠️ StackBlitz

### Syntax
```
stackblitz.com/~/github/jorgecafeitosa/GestiaPH
```

### What It Does
Starts a **complete development environment** in the browser using WebContainers.

### Features That Work
- ✅ Node.js runtime in browser
- ✅ Can run frontend React/Vite apps
- ✅ Terminal in browser
- ✅ Live preview

### Features That Don't Work
- ⚠️ **May struggle** with Node-specific packages
- ⚠️ `bun` specific features may not work
- ⚠️ Native modules (like some PostgreSQL drivers) may fail
- ⚠️ **Private repo** may need authorization

### When to Use
- Frontend-only projects (React, Vite, Next.js)
- Testing API calls without backend
- **Not for**: Full backend Node.js (like GestiaPH's `apps/api`)

### Example - GestiaPH
```
stackblitz.com/~/github/jorgecafeitosa/GestiaPH
# Or specific:
stackblitz.com/~/github/jorgecafeitosa/GestiaPH/tree/main/apps/web
```

### Notes for GestiaPH (Private Repo)
- **May work** for `apps/web` (React/Vite portion)
- **Likely won't work** for `apps/api` (Bun/Node specific)
- **Requires** GitHub OAuth authorization for private repos
- **Better option**: Local development with `bun run dev`

---

## 📊 Comparison Table - Which to Use When

| Tool | Edit | Terminal | Private Repo | Best For |
|------|------|----------|--------------|----------|
| **github.dev** | ✅ Yes | ❌ No | ✅ Yes | Quick edits, reviews |
| **github1s** | ❌ No | ❌ No | ✅ Yes | Reading only, fast |
| **githubbox** | ✅ Yes | ✅ Yes (limited) | ✅ Yes (with auth) | Testing web apps |
| **stackblitz** | ✅ Yes | ✅ Yes | ✅ Yes (with limits) | Frontend prototyping |

---

## 🎯 GestiaPH Team Recommendations

### 📁 **Daily Development**
1. **Use `github.dev`** for quick edits to any file
   - Example: `github.dev/jorgecafeitosa/GestiaPH/blob/main/apps/api/src/db/schema.ts`
   - Press `y` to get permanent link

2. **Use local `bun`** for anything that runs
   - `bun run dev` - starts the app
   - `bun run typecheck` - type validation
   - `bun run build` - builds the app

3. **Use `github1s`** for reading only
   - Example: `github1s.com/jorgecafeitosa/GestiaPH/tree/main/docs`
   - Perfect for reviewing specs, ADRs, documentation

### 🔧 **When Specific Scenarios Arise**

| Scenario | Recommended Tool |
|----------|-----------------|
| Quick fix to README or docs | `github.dev` + commit |
| Reviewing a PR diff | GitHub native `.diff` URL |
| Reading a specific function | `#L#` line range + `github1s` |
| Testing a small code change | `github.dev` (no terminal needed) |
| Sharing code with team | Permanent link (press `y`) |
| Full feature development | **Never** - use local `bun` environment |

### ⚠️ **What NOT to Do**
- ❌ Don't try to run `bun install` or `npm install` in browser tools
- ❌ Don't attempt full feature development in `github1s` (read-only)
- ❌ Don't use `gitbox` or `stackblitz` for API/backend code (Bun specific)
- ❌ Don't share sensitive data via third-party visualization tools

---

## 🔗 Quick Reference Links - GestiaPH

| Purpose | Link | Notes |
|---------|------|-------|
| **VS Code Browser** | `github.dev/jorgecafeitosa/GestiaPH` | Full editor, needs login |
| **Read-Only Fast** | `github1s.com/jorgecafeitosa/GestiaPH` | Fast, read-only |
| **Specific File** | `github.dev/jorgecafeitosa/GestiaPH/blob/main/apps/api/src/db/schema.ts#L10-L30` | Line range + editor |
| **Permanent Link** | After pressing `y` on any file | Gets hash-anchored URL |
| **PR Diff** | `github.com/jorgecafeitosa/GestiaPH/pull/123.diff` | Native diff |
| **Blame** | `github.com/jorgecafeitosa/GestiaPH/blob/main/file.ts/blame/main` | Who changed what |
| **Web Issues** | `github.com/jorgecafeitosa/GestiaPH/issues` | Issue tracker |
| **Graphify Local** | `bun run graphify:check` | **Preferred** over browser tools |

---

## 🚨 Security & Privacy Checklist (Private Repo)

- [ ] **Never** use GitIngest, DeepWiki, GitMCP on GestiaPH (private repo)
- [ ] **Always** verify the tool supports private repositories before use
- [ ] **Use** `github.dev` or `github1s` - these are official GitHub features
- [ ] **Never** insert API tokens, secrets, or credentials in browser-based tools
- [ ] **Check** that exposed code doesn't contain resident/financial data before sharing links
- [ ] **Prefer** local `bun` development for any backend/frontend work
- [ ] **Remember** that `github1s` is read-only - no modifications possible
- [ ] **Use** permanent links (press `y`) when sharing code snippets

---

## 📚 Related Documentation

- [AGENTS.md](AGENTS.md) - Team rules and guidelines
- [docs/index.md](docs/index.md) - Main documentation index
- [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md) - Stack catalog
- [graphify/README.md](docs/graphify/README.md) - Graphify configuration for local analysis
- [bun run --cwd apps/api seed](bun run --cwd apps/api seed) - Seed data generation

---

**Document Created:** 16/12/2026  
**Last Updated:** 16/12/2026  
**Classification:** Internal - Development Team  
**Owner:** CTO Office - GestiaPH  

---
*This guide is part of the GitHub URL Resources series. Categories 1 (AI/LLM) and 2 (Diagrams) are documented separately due to private repo limitations.*