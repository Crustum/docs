# CakePHP Scrutator Plugin

<a name="introduction"></a>
## Introduction

[Scrutator](https://github.com/Crustum/Scrutator) is a powerful introspection library for CakePHP applications. It walks through your codebase and collects detailed information about your application's components, including routes, controller actions, entities, enums, broadcast events, broadcast channels, environment variables, form validators, and Inertia.js shared data.

With Scrutator, you register callbacks that fire as each component is discovered. Each callback receives a detailed data transfer object (DTO) from `Crustum\Scrutator\Component` that you can decide what to do with. Discovery covers the host app and loaded plugins, and collectors are built on the sibling Investigator and Broadcasting packages.

Package: `crustum/scrutator` (`Crustum\Scrutator`).

Scrutator ships:

- Typed **components** (`src/Component/`): `Route`, `ControllerAction`, `Entity`, `Enum`, `BroadcastEvent`, `BroadcastChannel`, `EnvironmentVariable`, `InertiaSharedData`, `Validator`, JSON response shapes
- **Collectors** (`src/Collector/`) built on `Crustum\Investigator` (analyzer, types, ignore markers) and the sibling `Crustum\Broadcasting` engine registry
- An introspection **engine** (`src/Scrutator.php`) resolved from the Cake container; per-item `onX()` plus per-collection `onXs()` hooks, executed with `walk()`
- Path-scoped discovery over host app **and** loaded plugins via `setAppPaths()` / `setBasePaths()`

<a name="installation"></a>
## Installation

<a name="installing-the-plugin"></a>
### Installing the Plugin

Install via Composer:

```bash
composer require crustum/scrutator
```

Load the plugin:

```bash
bin/cake plugin load Crustum/Scrutator
```

> [!NOTE]
> Register the plugin in `config/plugins.php` (or `Application::bootstrap()`).

> [!TIP]
> **After the plugin is loaded**, install configuration with PluginManifest (suggested dependency):

```bash
bin/cake manifest install --plugin Crustum/Scrutator
```

That publishes `config/scrutator.php` and appends loading of that file to your application's bootstrap. After upgrading Scrutator, re-run the install with `--force` if you want the published config template refreshed from the package.

Alternatively, you can load the plugin in your `Application.php`:

```php
// In src/Application.php
public function bootstrap(): void
{
    parent::bootstrap();

    $this->addPlugin('Crustum/Scrutator');
}
```

If you prefer not to use PluginManifest, copy `vendor/crustum/scrutator/config/scrutator.php` to `config/scrutator.php` and load it from bootstrap:

```php
if (file_exists(CONFIG . 'scrutator.php')) {
    Configure::load('scrutator', 'default');
}
```

Requirements: PHP `>=8.4`, CakePHP `^5.4`, `crustum/investigator`, `crustum/broadcasting`, `nikic/php-parser`, `phpstan/phpdoc-parser`, `josegonzalez/dotenv`.

<a name="configuration"></a>
### Configuration

After installing, Scrutator's primary configuration file is located at `config/scrutator.php`. The file returns a `Scrutator` key read as `Configure::read('Scrutator.*')`:

```php
return [
    'Scrutator' => [
    ],
];
```

`ScrutatorPlugin::bootstrap()` loads `CONFIG . 'scrutator.php'` when it exists and `Scrutator` has not been configured yet, falling back to the plugin default. Cache directory and related Investigator settings come from the shared Investigator graph (see `ScrutatorPlugin::services()`).

Discovery roots are not config keys. Set them per run on the engine (and on every collector reached through `walk()`):

```php
$scrutator->setAppPaths(APP . 'Controller' . DS);
$scrutator->setBasePaths(CONFIG);
```

<a name="usage"></a>
## Usage

<a name="basic-usage"></a>
### Basic Usage

Resolve the engine from the Cake container — collectors are constructor-injected services, so do not `new Scrutator()` by hand:

```php
use Crustum\Scrutator\Component;
use Crustum\Scrutator\Scrutator;
use Cake\Collection\CollectionInterface;

/** @var \Crustum\Scrutator\Scrutator $scrutator */
$scrutator = $container->get(Scrutator::class);

// Register callbacks for individual items
$scrutator->onRoute(function (Component\Route $route) {
    echo $route->uri();
});

$scrutator->onEntity(function (Component\Entity $entity) {
    foreach ($entity->getAttributes() as $name => $type) {
        //
    }
});

$scrutator->onEnum(function (Component\Enum $enum) {
    //
});

$scrutator->onBroadcastEvent(function (Component\BroadcastEvent $event) {
    //
});

// Or register callbacks for entire collections
$scrutator->onRoutes(function (CollectionInterface $routes) {
    // Called once all of the routes have been discovered and processed
});

$scrutator->onEntities(function (CollectionInterface $entities) {
    // Called once all of the entities have been discovered and processed
});

// Walk through the application and trigger all callbacks
$scrutator->walk();
```

Available engine hooks:

| Per-item | Per-collection |
|----------|----------------|
| `onRoute()` | `onRoutes()` |
| `onControllerAction()` | `onControllerActions()` |
| `onEntity()` | `onEntities()` |
| `onEnum()` | `onEnums()` |
| `onBroadcastEvent()` | `onBroadcastEvents()` |
| `onBroadcastChannel()` | `onBroadcastChannels()` |
| `onEnvironmentVariable()` | `onEnvironmentVariables()` |
| `onInertiaSharedData()` | — |
| — | `onFormValidators()` |

`onFormValidators()` is collection-only: validators arrive keyed by form class, since the class name carries the namespace the converter groups by. Per-item callbacks cannot carry it.

<a name="what-scrutator-collects"></a>
### What Scrutator Collects

| Collector | Description |
| --------- | ----------- |
| **Routes** | All registered Cake routes with URIs, parameters, HTTP verbs, controllers, validation rules, and possible responses |
| **Controller Actions** | Controller classes and their public actions backing the routes |
| **Entities** | Cake entities with their attributes, types, and relationships (tables are read behind the entity; there is no attribute visibility whitelist or snake-case opt-out here) |
| **Enums** | PHP enums with their cases, values, and the meta each case's methods return |
| **Broadcast Events** | Events implementing `Crustum\Broadcasting\Event\BroadcastableInterface` with their names (from `broadcastEvent()`) and payloads (from `broadcastData()`) |
| **Broadcast Channels** | Registered broadcast channels from the Broadcasting engine registry |
| **Environment Variables** | Variables defined in the first `.env` file found across the base paths |
| **Inertia Shared Data** | Globally shared Inertia props (`share()` unions collapsed, runtime `withAllErrors` default applied) |
| **Form Validators** | `Cake\Form\Form::rules()` validators, keyed by form class (collection hook only) |

`Response`, `Table`, and `InertiaComponents` collectors exist as route/entity dependencies (response shapes and table metadata feeding `Route` / `Entity`), not as separate `walk()` targets.

Each collector skips whatever carries an ignore marker. See [Ignore Markers](#ignore-markers).

<a name="discovery-scope"></a>
### Discovery Scope

Every discovery surface (routes, entities, enums, broadcast channels/events, environment variables, validation, Inertia surface) covers the host app **and** loaded plugins, not the host app alone. Route and entity scan roots include plugin paths, not just `App.*`.

<a name="collectors"></a>
## Collectors

Collectors extend `Crustum\Scrutator\Collector\Collector`: a cached Cake `CollectionInterface` with `run()` (per-item) and `runOnCollection()` (whole collection) runners. `Scrutator::walk()` applies `setBasePaths()` / `setAppPaths()` to every collector that has callbacks, then runs it.

<a name="routes-collector"></a>
### Routes

The route collector reads ground truth from the Cake router: declared route `defaults` are the only URL-default source. No middleware source scanning. Each `Component\Route` carries its parameters, request validator (from `Collector\Form`), and possible responses (`Component\JsonResponse`, `Component\JsonApiResponse`, `Component\ResourceResponse`, `Component\InertiaResponse`).

<a name="controller-actions-collector"></a>
### Controller Actions

The controller-action collector finds controller classes and their public actions via the parser-based `Support\Inventory` plus Investigator analysis. Actions ignored with a marker drop their routes with them.

<a name="entities-collector"></a>
### Entities

Entities are the discovery unit: they are what controllers, resources, and events type-hint. The table behind each entity supplies associations and validation; columns come from `@property` docblocks with the table schema underneath when a connection is available. Tables whose entity cannot be resolved are collected under their own name so nothing discovered is silently dropped. Runtime `Table::associations()` reads are DB-safe per association.

<a name="enums-collector"></a>
### Enums

The enum collector finds native PHP enums via `Inventory::enums()` and returns `Component\Enum` DTOs (`name` plus `cases` keyed by name). Lazy `meta()` resolution is described in [Enum Meta](#enum-meta).

<a name="broadcast-events-collector"></a>
### Broadcast Events

The broadcast-event collector finds classes implementing `Crustum\Broadcasting\Event\BroadcastableInterface`. Event names come from `broadcastEvent()` literals and payloads from `broadcastData()`, with a public-property fallback.

<a name="broadcast-channels-collector"></a>
### Broadcast Channels

The broadcast-channel collector reads the Broadcasting engine registry (`BroadcasterInterface`, resolved in tests to the `Log` broadcaster). String resolvers at marked classes are dropped.

<a name="environment-variables-collector"></a>
### Environment Variables

The environment-variable collector parses the first `.env` file found across the base paths with the Cake `josegonzalez/dotenv` parser (`Loader::parse()` + `toArray()`). Boolean words such as `yes` / `no` cast per that parser.

<a name="inertia-shared-data-collector"></a>
### Inertia Shared Data

The Inertia shared-data collector finds Inertia middleware by base-class name (no hard Inertia dependency), collapses `share()` unions, and applies the runtime `withAllErrors` default.

<a name="form-validators-collector"></a>
### Form Validators

The form collector reads `Cake\Form\Form::rules()` via the Investigator parameter merge. Results are keyed by form class and only available through `onFormValidators()`.

<a name="enum-meta"></a>
## Enum Meta

An enum component carries its cases, and can also hand back what every no-argument method on the enum returns for each case, keyed by case name then method name:

```php
enum Status: string
{
    case Active = 'active';
    case Draft = 'draft';

    public function label(): string
    {
        return match ($this) {
            self::Active => 'Is Active',
            self::Draft => 'Is Draft',
        };
    }
}

$enum->meta(); // ['Active' => ['label' => 'Is Active'], 'Draft' => ['label' => 'Is Draft']]
```

Resolving means calling the methods, so it waits until you ask: collecting an enum never runs an application's own code. A method is left out unless it is public, declared on the enum itself, takes no required arguments, and returns something representable as data. Objects are unwrapped through `JsonSerializable`, `Arrayable`, or `Stringable`, and a backed enum comes back as its value. A method that throws, or returns something we cannot represent, is left out for that case alone, so a method covering only some cases still makes it through.

<a name="ignore-markers"></a>
## Ignore Markers

Every collector leaves out declarations an application has marked to be left behind, so a consumer cannot pass on something the author held back. Scrutator honors any attribute implementing the Investigator `Ignored` contract (read via `Crustum\Investigator\Support\Markers`), on an entity, an enum or one of its cases or methods, a broadcast event or channel, a form, and a controller class or action, whose routes are dropped with it. A relation pointing at a marked entity is dropped too, since no type is left to point at.

Markers can carry a condition, which Scrutator resolves as a Cake `Configure` key or a `[class, method]` callable:

```php
use Crustum\Investigator\Analyzed\Ignore;

#[Ignore(unless: 'services.fake_source_provider')]
case GitFake = 'gitfake';
```

`Ignores::evaluate()` reads string conditions with `Configure::read($condition, false)` and calls zero-argument `[class, method]` callables directly; anything else keeps the declaration hidden. Conditions are resolved while collecting, not while analyzing, so a cached analysis is still answered for the environment collecting it.

<a name="plugin-services"></a>
## Plugin Services

`ScrutatorPlugin::services()` shares the Investigator graph (`Analyzer`, `ArrayableResolver`) and wires every collector explicitly — the Cake container does not autowire. `Markers::registerConditionResolver()` is registered with `Ignores::evaluate(...)` wherever the graph is built, and `BroadcasterInterface` resolves to the ambient default broadcaster (`Broadcasting::get()`).
