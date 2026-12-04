# SKILLS.md - Skill Selection Contract

## 0. Principle
Load the minimum. A skill is installed and read **only** when a section needs it. More skills in context means
worse output.

## 1. Platform firewall
| Project platform | Allowed skill prefixes |
|---|---|
| web | `web-*`, `shared-*` (add `backend-*` for full-stack via `--allow-cross backend`) |
| mobile | `mobile-*`, `shared-*` (add `backend-*` for full-stack via `--allow-cross backend`) |
| desktop | `desktop-*`, `shared-*` (add `web-*` or `backend-*` only with user approval via `--allow-cross`) |
| backend | `backend-*`, `shared-*` |

Hard bans: DOM libraries (GSAP, Lenis, CSS scroll tricks) in mobile projects. Node-only APIs in the web
renderer. Mobile gesture libs in web projects.

## 2. Selection protocol
1. **Classify** the platform.
2. **Decompose** the request into sections (e.g. `hero`, `navigation`, `pricing`, `auth`, `settings`,
   `offline-sync`, `packaging`). Sections are units you can build and verify independently.
3. **Match** each section to the registry below using the *Use for sections* and *Pick when* columns.
4. **Budget**: max 3 skills per section, prefer 1-2. Max ~6 skills active in a whole project at the start.
5. **Tie-breakers** (in order): the more specific skill wins over the general one; the skill whose *Don't use when*
   is not triggered; the skill with fewer dependencies; ask the user only if two choices change the product.
6. **Record** the plan in `.agent/ACTIVE_SKILLS.md` (section -> skills -> one-line reason).
7. **Install just-in-time**, per section:
   `node .agent/.skills-source/scripts/install.mjs --platform <p> --skills <a,b> --section "<name>" --target .`
8. **Read only** the installed `SKILL.md` for the current section. Do not read other skills.
9. **Verify** with the skill's checklist plus `.agent/rules/02-quality-gates.md`.
10. **Remove** a skill that turned out unnecessary: `install.mjs --remove <name> --target .`

If nothing matches, state "no skill matched" and use the rules only.

## 3. Registry

### web
| Skill | Use for sections | Pick when | Don't use when |
|---|---|---|---|
| web-app-scaffold | project setup | starting a new site/app, choosing framework and folders | project already scaffolded |
| web-react | ui, components, state, performance | building React UIs, compound components, fixing waterfalls/re-renders | non-React static sites |
| web-nextjs | routing, app-router, data-fetching, seo, api | Next.js App Router, RSC boundaries, streaming, Server Actions | pure client-side Vite/SPA |
| web-scroll-scrubbed-video | hero, showcase, storytelling | video must play forward AND backward with scroll (GSAP + FFmpeg all-intra) | video should just autoplay/loop, or user needs a background loop |
| web-gsap-scrolltrigger | reveals, pinned sections, parallax, horizontal scroll | scroll-linked or scroll-triggered animation that is not video scrubbing | simple CSS hover/fade is enough |
| web-smooth-scroll-lenis | global scroll feel | user wants smooth/inertial scrolling site-wide | heavy native scroll containers, accessibility-first docs sites |
| web-hero-section | hero, above the fold | composing headline/CTA/media for first viewport | hero is only a scrubbed video (use that skill, add this only for copy layout) |
| web-responsive-layout | any layout work | grids, container, fluid type, breakpoints | - |
| web-image-optimization | galleries, hero images, cards | any raster images, LCP image tuning | no images |
| web-forms-validation | contact, signup, checkout, newsletter | any form that submits data | static content only |
| web-seo-metadata | head/meta, sitemap | public marketing site or content site | internal tool behind login |
| web-motion-ui-craft | hero, ui, motion, components, landing | choosing shadcn/Magic UI/Aceternity/Motion Primitives/uiverse/watermelon and crafting web micro-animations | mobile/backend or plain docs |
| web-e2e-playwright | testing, e2e, checkout, auth | Playwright E2E suites, Page Object Model, flaky-test prevention | pure unit tests |
| web-auth-security | auth, security, session | HttpOnly cookies, CSRF/XSS/CSP, OAuth PKCE, server-side session checks | backend-only microservices |
| web-browser-qa | qa, verification, ui | exploratory browser QA: console errors, 4xx/5xx, click-paths, 3-breakpoint overflow, CWV | unit tests |
| web-accessibility-audit | accessibility, forms, navigation, modals, ui | WCAG 2.2 AA semantics, form labels, ARIA, keyboard nav, focus trapping | backend APIs |
| web-bundler-tuning | build, performance, config | Vite/Turbopack chunk splitting, env boundaries, CJS/ESM interop, bundle size | runtime React state |
| web-tailwindcss | ui, styling, design-system, layout | Tailwind CSS v4 (`@import "tailwindcss"`, `@theme` tokens, Vite/PostCSS setup) | React Native or Flutter |
| web-unslop | ui, polish, hero, dashboard, landing | stripping AI slop (glows, purple gradients, emoji badges) and redline-polishing UI | backend APIs |
| web-logo-design | logo, branding, navigation, header | designing clean inline SVG logos & favicons (`tone="auto"`) when project has no logo | client provided final SVG |
| web-chrome-extension | setup, extension, background, content-script, popup | Chrome Extensions (Manifest V3, service workers, `chrome.storage`, messaging, CSP) | standard web apps |

### mobile
| Skill | Use for sections | Pick when | Don't use when |
|---|---|---|---|
| mobile-expo-scaffold | project setup | new React Native app | already scaffolded or bare native project |
| mobile-flutter-dart | project setup, ui, navigation, state, testing | building a Flutter 3 / Dart 3 mobile app | React Native / Expo projects |
| mobile-navigation | routing, tabs, modals, deep links, auth gating | multi-screen app | single-screen app |
| mobile-reanimated-gestures | transitions, sheets, swipe, drag | gestures or 60fps animations | simple opacity/scale handled by built-ins |
| mobile-60fps-ui | ui, motion, onboarding, feedback, transitions | clean mobile UI, 5 feedback states, and 60fps motion (pairs with `shared-design-tokens` + `mobile-flutter-dart` or `mobile-reanimated-gestures`; optional 60fps MCP) | web/desktop projects |
| mobile-offline-storage | persistence, caching, sync | offline use, local DB, cached lists | pure online, no persistence needed |
| mobile-flutter-review | ui, navigation, state, testing, review | Dart 3 sealed state, `context.mounted`, `const` widgets, GoRouter guards, Flutter review | React Native |
| mobile-react-native-patterns | ui, navigation, state, offline-sync | Expo Router params + Zod, TanStack Query, FlashList/FlatList, `expo-secure-store` | web DOM or Flutter |

### desktop
| Skill | Use for sections | Pick when | Don't use when |
|---|---|---|---|
| desktop-tauri-shell | app shell, native commands | small/fast app, Rust backend OK | needs full Node.js ecosystem in main process |
| desktop-electron-shell | app shell, native commands | needs Node APIs/native modules, team knows Electron | footprint matters most (prefer Tauri) |
| desktop-native-menus-shortcuts | menu bar, tray, shortcuts, command palette | any real desktop app | - |
| desktop-packaging-updates | installers, signing, auto-update, CI release | shipping to users | prototype only |
| desktop-e2e-testing | testing, e2e, packaging | Electron/Tauri/Windows UIA desktop E2E, isolated profiles, window/IPC lifecycle | pure web or mobile |

### backend
| Skill | Use for sections | Pick when | Don't use when |
|---|---|---|---|
| backend-nestjs | architecture, api, validation, auth, testing | structured modular Node/TS backend with DI | lightweight REST/BFF (use backend-express) |
| backend-express | architecture, api, validation, security | lightweight Express TypeScript REST API or BFF | large modular app needing DI (use backend-nestjs) |
| backend-postgresql | database, schema, migrations, performance | relational SQL schema, indexing, migrations, query tuning | NoSQL document store (use backend-mongodb) |
| backend-mongodb | database, schema, performance, queries | MongoDB collections, ESR indexes, aggregation pipelines | relational SQL (use backend-postgresql) |
| backend-api-design | api, architecture, routing | REST resource naming, HTTP status codes, pagination, idempotency, error contracts | GraphQL-only schemas |
| backend-caching-patterns | performance, caching, rate-limiting | cache-aside, TTL jitter, invalidation, token-bucket/sliding-window rate limiting | client-side state cache |
| backend-database-migrations | database, schema, migrations | expand-contract zero-downtime renames, `CONCURRENTLY` indexes, batched backfills | read-only query tuning |
| backend-docker-patterns | docker, devops, packaging | multi-stage Dockerfiles, `.dockerignore`, non-root user, Compose healthchecks | Kubernetes manifests |
| backend-deployment-patterns | deployment, ci, release | rolling/blue-green/canary rollouts, `/healthz` vs `/readyz`, `SIGTERM` shutdown, rollback | local-only prototypes |
| backend-python-patterns | architecture, setup, reliability | Python 3.11+ (`uv`, `ruff`, `pyright`/`mypy`, type hints, dataclasses, context managers) | Node.js / TS / Dart |
| backend-python-fastapi | api, architecture, auth, database | FastAPI async routers, Pydantic v2 schemas, `Depends()`, `lifespan`, async DB | Django or Flask |

### shared
| Skill | Use for sections | Pick when | Don't use when |
|---|---|---|---|
| combo-skills | workflow, audit, design, build | `/combo-skills` slash-command router installed with `--baseline` | - |
| shared-typescript | typescript, types, validation, architecture | configuring strict TS, discriminated unions, Zod parsing | non-TS or Dart/Flutter projects |
| shared-design-tokens | design system foundation | start of any UI project | tokens already exist |
| shared-api-client | data layer | app talks to an HTTP API | no backend |
| shared-state-management | state | cross-section client state or server cache | trivial local state |
| shared-testing | verification | any section with logic, forms, flows | throwaway prototype |
| shared-dsa-and-simplicity | architecture, search, caching, navigation, state, performance | choosing the simplest data structure/algorithm per section, avoiding $O(n^2)$ or over-engineering | trivial 1-to-1 CRUD |
| shared-project-audit | audit, analysis, architecture, refactoring | `/analyse` or `/audit` on an existing codebase before making changes | greenfield project with no code |
| shared-redesign-and-refactor | design, redesign, refactoring, polish, ui | `/design` to upgrade an existing app's UI/UX, tokens, and architecture section-by-section | before auditing an unfamiliar repo |
| shared-preproject-planning | planning, architecture, workflow, onboarding | pre-project stack/section planning and specialist-lens routing (`wshobson/agents`, `Understand-Anything`, `Gravitas`) | trivial 1-file edits |
| shared-skill-security | security, audit, ci | scanning skills for prompt injection/exfiltration/Trojan Source (`NVIDIA/skills` SkillSpector) before installing | normal app feature code |
| shared-reverse-and-rebuild | planning, architecture, reverse-engineering, build | inspecting a pasted link/app/video with REA (`rea`, `craft-anything`, `rea-video`, `reverse-engineer-marketing`), breaking into executable tasks, and rebuilding in a chosen stack | greenfield project with no reference |
| shared-tdd-workflow | testing, feature, bugfix | RED-GREEN-REFACTOR cycle, 80%+ coverage, regression tests before fixes | throwaway prototypes |
| shared-verification-loop | verification, ci, release | 6-phase gate (build, typecheck, lint, tests, audit.mjs, diff review) before claiming done | rapid mid-edit checks |
| shared-build-error-resolver | debugging, build, ci | minimal-diff resolution of TypeScript, bundler, and dependency build errors | feature work or refactors |
| shared-security-review | security, auth, api | OWASP Top 10, secret hygiene, input validation, auth/authz, dependency audit | static UI copy |
| shared-subagent-review | review, architecture, quality | fresh-context isolated reviewer prompts (code, security, architect, database) | trivial 1-line edits |
| shared-session-handoff | workflow, memory, handoff | cross-session `.agent/HANDOFF.md` continuity and learned-pattern capture | storing secrets |
| shared-error-handling | architecture, api, reliability | typed `AppError`/`Result`, bounded retries with jitter, timeouts, zero silent catches | static UI copy |
| shared-git-workflow | workflow, git, release | atomic branches, conventional commits, pre-PR diff tidying, conflict resolution | initial setup |
| shared-adr | architecture, planning, docs | numbered `docs/adr/NNNN-*.md` decision records with alternatives and consequences | trivial details |
| shared-skill-stocktake | workflow, audit, maintenance | auditing installed skills for overlap, bloat (>400 lines), and checklist compliance | feature code |
| shared-python-testing | testing, feature, bugfix | `pytest` fixtures, parametrize, `pytest-asyncio`, `httpx.AsyncClient`, `pytest-cov` | JS/TS or Flutter |

## 4. Skill authoring rules
- `SKILL.md` has frontmatter: `name`, `description`, `platform`, `sections`, `tags`, `requires`.
- `description` is written as a trigger: what it does and when to use it. Under 300 characters.
- Body under 400 lines. Put scripts in `scripts/`, code templates in `templates/`.
- Every skill ends with a **Checklist** the agent can verify.
- Every skill must be listed in the table above (enforced by `scripts/validate.mjs`).
