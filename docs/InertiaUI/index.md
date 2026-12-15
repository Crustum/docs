# CakePHP InertiaUI Plugin

<a name="introduction"></a>
## Introduction

The **InertiaUI** plugin is the bake-and-scaffold companion to the InertiaCakephp protocol adapter (`crustum/inertia-cakephp`). It generates Inertia controllers with DTO type-hints and matching Vue or React pages from your tables, and scaffolds a minimal frontend runtime (entry, layout, helpers, types, demo page, Vite + TypeScript setup) into the host application.

Baked pages bind to server-built links and the shared form row pattern, while baked controllers declare only queries, DTO type-hints, and components — the layout, the validation-failure status, and the paginated table payload live in shared behavior. Auth pages come from the scaffold itself, served by opt-in starter routes pointing at the host `UsersController`.

<a name="installation"></a>
## Installation

Install via Composer:

```bash
composer require crustum/inertia-ui
bin/cake plugin load Crustum/InertiaUI
```

> [!NOTE]
> Register the plugin in `config/plugins.php` (or `Application::bootstrap()`).

> [!TIP]
> **After the plugin is loaded**, install assets with PluginManifest (optional dependency `crustum/plugin-manifest`):

```bash
bin/cake manifest install --plugin Crustum/InertiaUI
```

The manifest provider is standalone, so the plugin loads and runs without `crustum/plugin-manifest` installed.

<a name="scaffolding-a-frontend"></a>
## Scaffolding a Frontend

`bin/cake inertia scaffold` copies the curated skeleton for one platform plus the platform-agnostic PHP runtime into the host application: entry, layout, helpers, types, one demo page, a reserved `routes/` dir, `package.json`, `vite.config.ts`, and `tsconfig.json`. It never overwrites existing files without `--force`:

```bash
bin/cake inertia scaffold --platform vue
bin/cake inertia scaffold --platform react --force
bin/cake inertia scaffold --path /path/to/app
```

The platform defaults to `vue`; `react` skeletons ship as well. `--path` changes the base application path (defaults to `ROOT`).

<a name="baking-controllers"></a>
## Baking Controllers

`bin/cake bake inertia-controller Posts` mirrors the core bake controller command — same action defaults, helpers, and test skeleton — with the Inertia shape only: new-style actions with DTO type-hints, the form-protection component, and server-built pagination. Pair with `bake inertia-template` for the matching pages:

```bash
bin/cake bake inertia-controller Posts
bin/cake bake inertia-controller Posts --no-test
```

Row caps for association option lists use `--list-limit`; `--actions` / `--no-actions` control which CRUD actions generate.

<a name="baking-pages"></a>
## Baking Pages

`bin/cake bake inertia-template Posts` mirrors the core bake template command — same model introspection, same per-action files — with the Inertia shape only: pages bound to actions, server-built links, and the shared form row pattern. Vue renders `.vue` pages, React renders `.tsx`:

```bash
bin/cake bake inertia-template Posts --platform vue
bin/cake bake inertia-template Posts --platform react
```

`--index-columns` limits index columns, `--list-limit` caps association option lists (default `200`), and `--path` sets the base application path for generated pages (defaults to the host `ROOT`).

<a name="starter-routes"></a>
## Starter Routes

`ScaffoldRoutes::register()` connects starter and auth routes onto the host builder. Call it once from the host `config/routes.php`, as the first statement of the returned closure, so starter URLs win over same-path defaults:

```php
return function (\Cake\Routing\RouteBuilder $routes): void {
    \Crustum\InertiaUI\Routing\ScaffoldRoutes::register($routes);
    // ... existing routes
};
```

Starter routes serve the scaffold pages (`/`, `/dashboard`, `/settings`); auth routes point at the host `UsersController` (CakeDC Users actions — no action code is copied): login, logout, register, password request/reset/change, and email verification, plus the `/users/*` plugin-style aliases that emailed links and external callers rely on. Named routes feed Viator (`bin/cake viator routes`) so `@/routes` imports resolve. Nothing here is loaded automatically — the host opts in explicitly, and deletes the call once real pages take over.

<a name="shared-controller-behavior"></a>
## Shared Controller Behavior

Baked controllers use `InertiaControllerTrait`, which keeps baked actions at core-bake size: the Inertia layout, the validation-failure status, and the paginated table payload live here once instead of being repeated in every controller. Counting, page clamping, and sorting stay on stock datasource defaults — the table payload is mapped from the stock paginator result, never recomputed. Tamper protection pairs through the baked `initialize()`: bypasses derive from the request object and the table, the page token ships per visit, and JSON posts stay covered by the CSRF header, DTO validation, mass-assignment guards, and RBAC.

<a name="navigation"></a>
## Navigation

`NavigationComponent` shares the filtered navigation tree as the `navigation` prop. Opt in from the host `AppController::initialize()`:

```php
$this->loadComponent('Crustum/InertiaUI.Navigation', [
    'menus' => ['front' => AppMenu::class],
]);
```

Menu builders stay auth-free: they describe the tree (`Menu` / `Node` via `MenuBuilderInterface`), and filtering runs through the component's own authorization check — one cached tree per menu and role, with logged-out visitors sharing the `bypassAuth` subset.

<a name="console-commands"></a>
## Console Commands

| Command | Purpose |
|---------|---------|
| `bin/cake inertia scaffold [--platform=vue] [--force] [--path=...]` | Scaffold the frontend runtime for one platform |
| `bin/cake bake inertia-controller <Name>` | Bake an Inertia controller with DTOs |
| `bin/cake bake inertia-template <Name> [--platform=vue]` | Bake Inertia pages (Vue `.vue` or React `.tsx`) |
