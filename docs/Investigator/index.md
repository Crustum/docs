# CakePHP Investigator Plugin

<a name="introduction"></a>
## Introduction

CakePHP Investigator is a static analysis tool that extracts detailed PHP and CakePHP-specific information from your code. It parses and analyzes PHP files to extract comprehensive metadata about classes, methods, properties, return types, and more — making this information available in a structured, consumable format for use by other tools and packages.

Package: `crustum/investigator` (`Crustum\Investigator`).

Shipped trees use singular folder names (`Analysis`, `Analyzer`, `Analyzed`, `Contract`, `DocBlockResolver`, `NodeResolver`, `Resolver`, `Result`, `Support`, `Trait`, `Type`, `Visitor`).

> [!IMPORTANT]
> Investigator follows Surveyor's pre-`1.0.0` API. The API is subject to change. All notable changes are documented in the [changelog](../CHANGELOG.md).

Investigator inspects your tables when analysis reaches them (which needs a brief database connection) and resolves services through the Cake container to get more detailed information in the analysis.

Analysis runs slower than is ideal and uses more memory than desired; performance improvements are welcome.

<a name="installation"></a>
## Installation

<a name="installing-the-plugin"></a>
### Installing the Plugin

Install via Composer:

```bash
composer require crustum/investigator
```

Load the plugin:

```bash
bin/cake plugin load Crustum/Investigator
```

> [!NOTE]
> Register the plugin in `config/plugins.php` (or `Application::bootstrap()`).

> [!TIP]
> **After the plugin is loaded**, install configuration with PluginManifest:

```bash
bin/cake manifest install --plugin Crustum/Investigator
```

That publishes `config/investigator.php` and appends loading of that file to your application's bootstrap. After upgrading Investigator, re-run the install with `--force` if you want the published config template refreshed from the package.

Alternatively, you can load the plugin in your `Application.php`:

```php
// In src/Application.php
public function bootstrap(): void
{
    parent::bootstrap();

    $this->addPlugin('Crustum/Investigator');
}
```

If you prefer not to use PluginManifest, copy `vendor/crustum/investigator/config/investigator.php` to `config/investigator.php` and load it from bootstrap:

```php
if (file_exists(CONFIG . 'investigator.php')) {
    Configure::load('investigator', 'default');
}
```

Engine services are wired in `InvestigatorPlugin::services()` with explicit constructor bindings: `Reflector`, `DocBlockResolver`, `Parser\DocBlockParser`, `Resolver\NodeResolver`, `Parser\Parser`, `Analyzer`, `ArrayableResolver`, `ModelAnalyzer`, and `ResourceAnalyzer`. The Cake container does not autowire, and the engine graph is cyclic, so each service resolves its collaborators lazily through the shared container.

<a name="configuration"></a>
### Configuration

After installing via the manifest, Investigator's primary configuration file is located at `config/investigator.php`. Settings are read as `Configure::read('Investigator.*')`.

```php
return [
    'Investigator' => [
        'userEntity' => null,
    ],
];
```

| Key | Purpose |
|-----|---------|
| `userEntity` | Entity class name read as the request user type when analysis reaches the authenticated user. |

<a name="basic-usage"></a>
## Basic Usage

<a name="analyzing-a-file"></a>
### Analyzing a File

The primary way to use Investigator is through the `Analyzer` class, which can analyze PHP files and extract detailed information:

```php
use Crustum\Investigator\Analyzer\Analyzer;

/** @var \Cake\Core\ContainerInterface $container */
$analyzer = $container->get(Analyzer::class);

// Analyze a file by path
$result = $analyzer->analyze('/path/to/your/File.php');

// Access the analyzed scope
$scope = $result->analyzed();

// Access the class result
$classResult = $result->result();
```

Services may also receive `Analyzer` through constructor injection, using the same `InvestigatorPlugin::services()` bindings the host application gets.

<a name="analyzing-a-class"></a>
### Analyzing a Class

You can also analyze a class directly by its fully qualified class name:

```php
use Crustum\Investigator\Analyzer\Analyzer;

/** @var \Cake\Core\ContainerInterface $container */
$analyzer = $container->get(Analyzer::class);

$result = $analyzer->analyzeClass(\App\Model\Entity\User::class);
$classResult = $result->result();
```

<a name="working-with-results"></a>
## Working with Results

<a name="classlikeresult"></a>
### ClassLikeResult

After analyzing a file containing a class or interface, you'll receive a `ClassLikeResult` object that provides access to its metadata:

```php
use Crustum\Investigator\Analyzer\Analyzer;

/** @var \Cake\Core\ContainerInterface $container */
$analyzer = $container->get(Analyzer::class);
$classResult = $analyzer->analyzeClass(\App\Model\Entity\User::class)->result();

// Get class information
$name = $classResult->name();           // 'App\Model\Entity\User'
$namespace = $classResult->namespace(); // 'App\Model\Entity'
$filePath = $classResult->filePath();

// Check inheritance
$extends = $classResult->extends();      // Returns array of parent classes
$implements = $classResult->implements(); // Returns array of interfaces

// Check if class implements specific interfaces
if ($classResult->implements(\JsonSerializable::class)) {
    // ...
}
```

`isArrayable()` reports the "converts to array" surface (`Cake\Datasource\EntityInterface`). `asArray()` and `asJson()` resolve the entity's serialization methods the same way `ArrayableResolver` does.

<a name="methods"></a>
### Methods

Access information about class methods:

A method marked to be left out is hidden from every one of these, so `hasMethod()` returns false for it and `getMethod()` returns null. See [Ignore Markers](#ignore-markers).

```php
// Check if a method exists
if ($classResult->hasMethod('store')) {
    $method = $classResult->getMethod('store');

    // Get method name
    $methodName = $method->name();

    // Get return type
    $returnType = $method->returnType();

    // Get parameters
    $parameters = $method->parameters();

    // Get validation rules (if any are defined in the method)
    $rules = $method->validationRules();
}

// Get all public methods
$publicMethods = $classResult->publicMethods();

// Read a method past the marker filter, to inspect a marker rather than act on it
$raw = $classResult->method('store');
```

<a name="properties"></a>
### Properties

Access information about class properties:

As with methods, a property marked to be left out is hidden from these, and `getProperty()` returns null for it.

```php
// Check if a property exists
if ($classResult->hasProperty('email')) {
    $property = $classResult->getProperty('email');

    $name = $property->name;
    $type = $property->type;
    $visibility = $property->visibility; // 'public', 'protected', or 'private'
}

// Get all public properties
$publicProperties = $classResult->publicProperties();

// Read a property past the marker filter
$raw = $classResult->property('email');
```

<a name="constants"></a>
### Constants

Access class constants:

```php
if ($classResult->hasConstant('STATUS_ACTIVE')) {
    $constant = $classResult->getConstant('STATUS_ACTIVE');
}
```

<a name="ignore-markers"></a>
## Ignore Markers

A tool that turns an application into client-side code needs a way for the author of that application to say "leave this one out". Investigator recognizes the marker and hides what it covers; it does not decide what the marker is called, so each consumer ships an attribute in its own vocabulary.

An attribute class is a marker if it implements `Crustum\Investigator\Contract\Ignored`. Nothing needs registering:

```php
use Attribute;
use Crustum\Investigator\Contract\Ignored;

#[Attribute(Attribute::TARGET_ALL)]
final class Ignore implements Ignored
{
    //
}
```

Marked members are hidden wherever a result hands members out: `publicMethods()`, `publicProperties()`, `hasMethod()`, `getMethod()`, `hasProperty()`, `getProperty()`, `asArray()`, and `asJson()`. A marked class, interface, or method is reported by `isIgnored()`. To read a member past the filter, ask for it by name through `method()` or `property()`.

<a name="conditions"></a>
### Conditions

A marker can apply only some of the time. Implement `ConditionallyIgnored` and the two conditions are read from the attribute as written:

```php
use Attribute;
use Crustum\Investigator\Contract\ConditionallyIgnored;

#[Attribute(Attribute::TARGET_ALL)]
final class Ignore implements ConditionallyIgnored
{
    public function __construct(
        public readonly string|array|null $unless = null,
        public readonly string|array|null $when = null,
    ) {
    }

    public function unless(): string|array|null
    {
        return $this->unless;
    }

    public function when(): string|array|null
    {
        return $this->when;
    }
}
```

`unless` keeps the declaration while its condition passes; `when` leaves it out while its condition passes. A condition is a config key or a `[class, method]` callable — nothing else counts as one, so a marker given anything else still hides. Investigator does not decide what a condition means, so register a resolver:

```php
use Cake\Core\Configure;
use Crustum\Investigator\Support\Markers;

Markers::registerConditionResolver(fn (string|array $condition) => is_string($condition)
    ? (bool)Configure::read($condition, false)
    : (bool)call_user_func($condition));
```

Register the resolver before reading results. Until one is registered nothing can answer a condition, and an unanswerable condition is not a failing one: every conditional marker hides, the same as one whose condition could not be read.

Conditions are resolved when a member is read, not while the file is analyzed, so a cached analysis holds the condition and never the answer to it. A condition that cannot be read at all — an expression Investigator cannot evaluate — leaves the declaration out whichever argument carried it.

Only a marker implementing `ConditionallyIgnored` carries conditions. An argument on any other marker is left alone, so an attribute that is unconditional by contract cannot be switched off by one. Name the constructor parameters `unless` and `when`. A positional argument is matched against the marker's own constructor parameters, but both readers then look for those two names: reading an attribute out of a file goes by the parameter name, while instantiating it goes through the contract methods. Parameters named anything else are not seen by the file reader, which leaves the marker unconditional there while instantiating it honors the condition.

<a name="comment-tags"></a>
### Comment Tags

An array key cannot carry an attribute, so register a comment tag instead:

```php
Markers::registerTags('ignore');
```

The tag can sit above the key or at the end of its line, and keys are matched by position rather than by what the parser attached the comment to:

```php
return [
    'name' => $this->name,
    'ssn' => $this->ssn, // @ignore
    // @ignore
    'token' => $this->token,
];
```

A tag in a doc block also marks the declaration it belongs to. No tag is honored until it is registered.

<a name="markers-you-cannot-change"></a>
### Markers You Cannot Change

To treat an attribute from another package as a marker, register it by name:

```php
Markers::registerAttributes(\Vendor\Package\Attributes\Internal::class);
```

Markers on declarations reached through reflection rather than through the file — a member from a trait or a parent class — are read with `Markers::fromReflection($reflection)`, which returns an `IgnoreMarker` or null.

<a name="type-system"></a>
## Type System

Investigator includes a comprehensive type system for representing PHP types. All types implement the `Crustum\Investigator\Type\Contract\Type` interface.

<a name="available-types"></a>
### Available Types

| Type | Description |
|------|-------------|
| `StringType` | Represents string values |
| `IntType` | Represents integer values |
| `FloatType` | Represents floating-point values |
| `BoolType` | Represents boolean values |
| `ArrayType` | Represents array values |
| `ArrayShapeType` | Represents arrays with specific key/value types |
| `ClassType` | Represents class/object instances |
| `UnionType` | Represents union types (e.g., `string\|int`) |
| `IntersectionType` | Represents intersection types |
| `NullType` | Represents null values |
| `VoidType` | Represents void return types |
| `MixedType` | Represents mixed types |
| `CallableType` | Represents callable types |
| `NeverType` | Represents never return types |

<a name="creating-types"></a>
### Creating Types

Use the `Type` factory class to create type instances:

```php
use Crustum\Investigator\Type\Type;

// Primitive types
$stringType = Type::string();
$intType = Type::int();
$boolType = Type::bool();
$floatType = Type::float();
$nullType = Type::null();
$voidType = Type::void();
$mixedType = Type::mixed();

// Arrays
$arrayType = Type::array([]);
$arrayShapeType = Type::arrayShape(Type::string(), Type::int());

// Union types
$unionType = Type::union(Type::string(), Type::null());

// Intersection types
$intersectionType = Type::intersection($type1, $type2);

// Convert from values
$type = Type::from('string'); // Returns StringType
$type = Type::from(42);       // Returns IntType with value
```

<a name="type-checking"></a>
### Type Checking

```php
use Crustum\Investigator\Type\ClassType;
use Crustum\Investigator\Type\StringType;
use Crustum\Investigator\Type\Type;

// Check if type is a specific class
if (Type::is($returnType, StringType::class)) {
    // Handle string type
}

// Check multiple types
if (Type::is($returnType, StringType::class, ClassType::class)) {
    // Handle string or class type
}

// Compare types
if (Type::isSame($type1, $type2)) {
    // Types are the same
}
```

<a name="type-properties"></a>
### Type Properties

All types support common properties:

```php
// Nullability
$type->isNullable();
$type->nullable(true);  // Mark as nullable

// Optionality
$type->isOptional();
$type->optional();      // Mark as optional
$type->required();      // Mark as required

// String representation
$typeString = $type->toString();
```

<a name="caching"></a>
## Caching

Investigator includes a caching system to improve performance when analyzing files repeatedly. Entries are cached in memory with optional signed disk persistence. The cache automatically tracks file modification times and invalidates entries when files change. Dependencies between files are also tracked, so changes to parent classes or traits will invalidate dependent caches.

<a name="programmatic-configuration"></a>
### Programmatic Configuration

```php
use Crustum\Investigator\Analyzer\AnalyzedCache;

// Enable disk caching
AnalyzedCache::setCacheDirectory(CACHE . 'investigator' . DIRECTORY_SEPARATOR);
AnalyzedCache::enable();

// Or use the convenience method
AnalyzedCache::enableDiskCache(CACHE . 'investigator' . DIRECTORY_SEPARATOR);

// Disable caching
AnalyzedCache::disable();

// Clear all cached data
AnalyzedCache::clear();

// Clear only in-memory cache
AnalyzedCache::clearMemory();
```

`setCacheDirectory()` creates the directory when needed and writes a `.gitignore` for it. `enable()` requires a cache directory to be set first and throws when none is set.

<a name="model-analysis"></a>
## Model Analysis

Investigator includes special support for analyzing CakePHP models, including automatic detection of:

- Table columns and their types
- Model associations
- Entity virtuals and accessible fields

Investigator reads CakePHP models directly: columns come from `Table::getSchema()`, relations from `Table::associations()`, and computed attributes from the entity's `_get*()` virtuals gated on `$_virtual`. Model merging never throws, so an unavailable database or related class cannot break file analysis.

```php
use Crustum\Investigator\Analyzer\Analyzer;

/** @var \Cake\Core\ContainerInterface $container */
$analyzer = $container->get(Analyzer::class);
$result = $analyzer->analyzeClass(\App\Model\Entity\User::class)->result();

// Properties will include table columns and entity virtuals
$emailProperty = $result->getProperty('email');

// Relationship methods are flagged
$method = $result->getMethod('posts');
if ($method->isModelRelation()) {
    // This is a relationship method
}
```

<a name="resource-analysis"></a>
## Resource Analysis

Any serializable entity counts as an API resource carrier. Investigator reads its shape directly from the entity: model attributes plus relations, the same surface `JsonView` encodes.

```php
use Crustum\Investigator\Analyzer\ResourceAnalyzer;

/** @var \Cake\Core\ContainerInterface $container */
$analyzer = $container->get(ResourceAnalyzer::class);

// Merge entity model properties into a resource result
$analyzer->injectModelProperties(\App\Model\Entity\User::class, $result, $scope);

// Resolve the API data shape of an entity into its result
$analyzer->resolveDataShape(\App\Model\Entity\User::class, $result, $scope);

// Build a ResourceResponse for an entity class (null when not serializable)
$response = $analyzer->buildResourceResponse(\App\Model\Entity\User::class);
$collection = $analyzer->buildResourceResponse(\App\Model\Entity\User::class, true);
```

<a name="scope-information"></a>
## Scope Information

When analyzing files, Investigator provides detailed scope information including:

<a name="namespace-and-use-statements"></a>
### Namespace and Use Statements

```php
$scope = $analyzer->analyze($path)->analyzed();

// Get namespace
$namespace = $scope->namespace();

// Get resolved use statement
$fullyQualified = $scope->getUse('Request'); // 'Cake\Http\ServerRequest'

// Get all use statements
$uses = $scope->uses();
```

<a name="variable-state-tracking"></a>
### Variable State Tracking

Investigator tracks variable types and states throughout method bodies:

```php
$stateTracker = $scope->state();

// Access tracked variables
$variables = $stateTracker->variables();

// Access tracked properties
$properties = $stateTracker->properties();
```
