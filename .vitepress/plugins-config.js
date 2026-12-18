/**
 * Central plugins configuration
 * This list defines all available plugins with their metadata
 * Used by both the home page features and the plugins index page
 *
 * Order matters: the first RECENT_PLUGINS_COUNT entries (see constants.js)
 * appear as "recent" on the home page. Put newly documented plugins at the top.
 */
export const pluginsConfig = [
  {
    title: 'Mongo Plugin',
    details: 'MongoDB ODM for CakePHP applications with direct ORM parity: collections correspond to tables and documents to entities, with the same find, save and delete flow, validation, rules, behaviors, events, and Bake workflows as SQL code. Documents support nesting under a typed schema defined through migrations, with embedOne, embedMany, classic associations, and DBRef references. Queries compile to find and aggregation pipelines with eager loading, full text, geospatial and vector search, transactions, and versioned migrations. An ORM-to-ODM bridge links SQL tables and MongoDB collections, with Mongo-backed cache, lock, and session engines for standalone, replica set, and Atlas deployments.',
    link: '/Mongo/',
    name: 'Mongo',
    category: 'ORM',
    featured: true,
    githubUrl: 'https://github.com/Crustum/cakephp-mongo-odm'
  },
  {
    title: 'AiDialog Plugin',
    details: 'Unified API for building chat bots in CakePHP applications. Bots are registered once with BotRegistrar, with drivers for Slack, Slack Socket Mode, Telegram, Telegram polling, GitHub, GitLab, Teams, RocketChat webhook and socket, web pages, and the terminal. AiDialog owns bot registration, threads, handlers, agent bots, cards, attachments, tool approvals, and web chat, sharing transport through crustum/ai-interaction.',
    link: '/AiDialog/',
    name: 'AiDialog',
    featured: true,
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/cakephp-ai-dialog'
  },
  {
    title: 'AiObservability Plugin',
    details: 'Records and displays AI operations performed by CakePHP applications using crustum/cakephp-ai. Supported SDK events are built into traces with model steps, tool calls, streaming lifecycle, token usage, estimated costs, latency, errors, and provider failover, presented in a dashboard with conversations and a JSON API. Recorder failures are isolated from the AI response.',
    link: '/AiObservability/',
    name: 'AiObservability',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/ai-observability'
  },
  {
    title: 'InertiaCakephp Plugin',
    details: 'Inertia.js server-side adapter for CakePHP applications. Controllers, routing, middleware, authentication, and data fetching remain server-side while the view layer is replaced with JavaScript page components and no separate API layer. Handles shared props, partial reloads, deferred, merge, scroll, once and live props, asset-version conflicts, redirects, flash data, validating requests with Precognition, SSR, exception rendering, and DevTools recording.',
    link: '/InertiaCakephp/',
    name: 'InertiaCakephp',
    featured: true,
    category: 'Integration',
    githubUrl: 'https://github.com/Crustum/inertia-cakephp'
  },
  {
    title: 'Viator Plugin',
    details: 'Bridges CakePHP backends and TypeScript frontends. Scans routes, controller actions, entities, forms, enums, Inertia responses, broadcast definitions, and VITE environment variables, then generates fully-typed TypeScript - route functions with parameter validation, named-route helpers, form and entity types, enum constants, Inertia and broadcast types, and typed import.meta.env declarations - through a single Scrutator and Investigator walk.',
    link: '/Viator/',
    name: 'Viator',
    category: 'Integration',
    githubUrl: 'https://github.com/Crustum/viator'
  },
  {
    title: 'Scrutator Plugin',
    details: 'Introspection library for CakePHP applications. Walks the codebase and collects routes, controller actions, entities, enums, broadcast events and channels, environment variables, form validators, and Inertia shared data, delivering each discovered component to registered callbacks as a detailed DTO, built on the Investigator and Broadcasting packages.',
    link: '/Scrutator/',
    name: 'Scrutator',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/scrutator'
  },
  {
    title: 'Panifex Plugin',
    details: 'Autonomous coding-agent backend for CakePHP applications. Reads the codebase, edits files, runs tests, reviews pull requests, upgrades dependencies, and heals failed jobs through interactive and headless coder sessions, with console commands for code, review, fix, test, upgrade, evals, TUI chat, an MCP server, and web, Slack, Telegram, and RocketChat integrations.',
    link: '/Panifex/',
    name: 'Panifex',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/panifex'
  },
  {
    title: 'Investigator Plugin',
    details: 'Static analysis tool for CakePHP applications. Parses and analyzes PHP files through a shared Analyzer engine to extract structured metadata about classes, methods, properties, and return types, including Cake-specific Table schema, associations, and Entity virtuals, for consumption by other tools and packages.',
    link: '/Investigator/',
    name: 'Investigator',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/investigator'
  },
  {
    title: 'InertiaUI Plugin',
    details: 'Bake-and-scaffold companion to the InertiaCakephp protocol adapter. Generates Inertia controllers with DTO type-hints and matching Vue or React pages from application tables, and scaffolds a minimal frontend runtime with entry, layout, helpers, types, demo page, and Vite plus TypeScript setup into the host application.',
    link: '/InertiaUI/',
    name: 'InertiaUI',
    category: 'Frontend',
    githubUrl: 'https://github.com/Crustum/inertia-ui'
  },
  {
    title: 'DebugBar Plugin',
    details: 'Debugging toolbar and left-side inspector for CakePHP applications. Captures the current request into an SQLite store and surfaces per-panel evidence - request data, SQL queries with slow, repeated and N+1 analysis, a merged timeline, findings, cache, logs, exceptions, events, models, views, HTTP client, and mail - through server-rendered fragments, a bounded JSON API, and read-only MCP tools for coding agents. Intended for single-user local development only.',
    link: '/DebugBar/',
    name: 'DebugBar',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/debug-bar'
  },
  {
    title: 'AiTui Plugin',
    details: 'Terminal chat screen for interacting with AI agents from CakePHP console applications. Streams agent answers token by token, renders tool invocations inline, and provides slash commands with selection panels, input recall with history, queued messages submitted mid-turn, and persisted conversations through the driver store, with turns running through Crustum AiInteraction contracts.',
    link: '/AiTui/',
    name: 'AiTui',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/ai-tui'
  },
  {
    title: 'AiNexus Plugin',
    details: 'Browser development dashboard for interacting with AI agents in CakePHP applications. Agent discovery, a chat playground with streaming and tool inspection, and conversation history browsing are provided through HTTP controllers, a Vue 3 frontend, and console commands for pruning stored conversations.',
    link: '/AiNexus/',
    name: 'AiNexus',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/ai-nexus'
  },
  {
    title: 'AiInteraction Plugin',
    details: 'UI-agnostic interaction contracts for AI agents in CakePHP applications. Provides dispatching of slash commands, turn running, session and conversation management, input recall with history, per-user preferences, and session title generation for terminal hosts through crustum/ai-tui and web hosts through the command interceptor.',
    link: '/AiInteraction/',
    name: 'AiInteraction',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/ai-interaction'
  },
  {
    title: 'DevConsole Plugin',
    details: 'Runs everything needed for local CakePHP development from a single terminal window: the dev server and Vite asset watcher run concurrently in labeled, color-coded tabs with searchable output and automatic restarts on failure. Also manages queue workers, lists and stops processes, switches display modes and runners, and tails or serves application logs including a full log TUI.',
    link: '/DevConsole/',
    name: 'DevConsole',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/cakephp-dev-console'
  },
  {
    title: 'Stimulus Plugin',
    details: 'Supercharges CakePHP application performance by serving it with high-powered application servers including FrankenPHP, RoadRunner, Swoole, and Open Swoole. Boots the application once inside a long-lived worker and reuses that instance across requests, with HTTPS and Nginx setups, file watching, worker reloads, container and request injection, concurrent tasks, ticks and intervals, shared Stimulus cache, and Swoole tables — plus guidance on resetting request-specific state and managing memory leaks.',
    link: '/Stimulus/',
    name: 'Stimulus',
    category: 'Performance',
    githubUrl: 'https://github.com/Crustum/stimulus'
  },
  {
    title: 'JsonField Plugin',
    details: 'Treats a JSON column as a nested-entity store inside your CakePHP application. Schema and per-path types are declared declaratively with PHP attributes, then paths become first-class addresses everywhere: filter, order, and compare against path values in SQL, hydrate nested entities and embeds, marshal and cast per-path types, persist changes as atomic engine-native path updates instead of whole-column rewrites, and join related tables through JSON foreign keys — across PostgreSQL, MySQL, and SQLite.',
    link: '/JsonField/',
    name: 'JsonField',
    category: 'Data',
    githubUrl: 'https://github.com/Crustum/cakephp-json-field'
  },
  {
    title: 'AI Plugin',
    details: 'Unified, expressive API for interacting with AI providers such as OpenAI, Anthropic, Gemini, Azure, Bedrock, Groq, xAI, DeepSeek, Mistral, Ollama, and OpenRouter. Build intelligent agents with tools, sub-agents, and structured output, generate images, synthesize and transcribe audio, create vector embeddings with reranking, and stream or queue agent runs — all through a consistent, CakePHP-friendly interface with database-backed conversation storage.',
    link: '/Ai/',
    name: 'Ai',
    featured: true,
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/cakephp-ai'
  },
  {
    title: 'Meta Plugin',
    details: 'Fluent API for managing the document head in CakePHP applications, with support for title and meta tags, Open Graph, canonical URLs, robots directives, performance hints, and structured data. Works through the Head helper and resolves metadata from page defaults, route options, runtime calls, and error pages.',
    link: '/Meta/',
    name: 'Meta',
    category: 'Frontend',
    githubUrl: 'https://github.com/Crustum/Meta'
  },
  {
    title: 'Audit Plugin',
    details: 'Diagnoses common configuration, environment, and infrastructure problems in CakePHP applications before they reach users. One diagnostic, one check; issues that cannot be repaired safely are reported with clear remediation steps.',
    link: '/Audit/',
    name: 'Audit',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/Audit'
  },
  {
    title: 'Rhythm Plugin',
    details: 'Real-time application performance monitoring for CakePHP 5.x with comprehensive metric collection, storage, and visualization. Tracks server resources, HTTP request patterns, slow database queries, queue and background job performance, exceptions, outgoing API calls, and cache hit rates across multiple servers. Ships a live dashboard with interactive widgets plus CLI tooling, configurable sampling and grouping, Redis ingest, and database or Redis storage with automatic aggregation.',
    link: '/Rhythm/',
    name: 'Rhythm',
    category: 'Performance',
    githubUrl: 'https://github.com/Crustum/rhythm'
  },
  {
    title: 'Explorator Plugin',
    details: 'Driver-based full-text search for CakePHP Tables and Entities. Built-in database and collection engines, plus Algolia, Meilisearch, and Typesense drivers, with queue sync and a TestSuite fake engine.',
    link: '/Explorator/',
    name: 'Explorator',
    category: 'Data',
    githubUrl: 'https://github.com/Crustum/explorator'
  },
  {
    title: 'MCP Plugin',
    details: 'Model Context Protocol server and client support for CakePHP. Expose tools, resources, prompts, and apps to AI agents over HTTP or STDIO, with OAuth 2.1 authentication.',
    link: '/Mcp/',
    name: 'Mcp',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/mcp'
  },
  {
    title: 'Ignis Plugin',
    details: 'AI-assisted CakePHP development with composable guidelines, on-demand agent skills, skill packs, and an MCP server for live application context.',
    link: '/Ignis/',
    name: 'Ignis',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/ignis'
  },
  {
    title: 'Speculum Plugin',
    details: 'Debug assistant for CakePHP applications. Records requests, exceptions, logs, queries, jobs, mail, and related runtime activity into a searchable dashboard, with a small MCP surface for agents.',
    link: '/Speculum/',
    name: 'Speculum',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/speculum'
  },
  {
    title: 'Scheduling Plugin',
    details: 'CakePHP task scheduling with a fluent cron-style API, sub-minute precision, overlap prevention, single-server locks, background execution, and before/after/success/failure hooks.',
    link: '/Scheduling/',
    name: 'Scheduling',
    category: 'Jobs',
    githubUrl: 'https://github.com/Crustum/cakephp-scheduling'
  },
  {
    title: 'Queue Plugin',
    details: 'Dispatchable job helpers on top of cakephp/queue: self-dispatch, per-job queue configuration, tags, and pending/pushed events with an optional additive host emitter.',
    link: '/Queue/',
    name: 'Queue',
    category: 'Jobs',
    githubUrl: 'https://github.com/Crustum/cakephp-queue'
  },
  {
    title: 'Tessera Plugin',
    details: 'Full OAuth2 server for CakePHP built on League OAuth2 Server. Authorization codes, client credentials, device grant, and personal access tokens with cakephp/authentication.',
    link: '/Tessera/',
    name: 'Tessera',
    category: 'Auth',
    githubUrl: 'https://github.com/Crustum/tessera'
  },
  {
    title: 'Inspector Plugin',
    details: 'Package and stack detection for CakePHP projects. Reads lockfiles and optionally source to report dependencies, frontend stack, AI agents, editors, and codebase conventions.',
    link: '/Inspector/',
    name: 'Inspector',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/inspector'
  },
  {
    title: 'Essentia Plugin',
    details: 'Agent-optimized output for PHP tools in CakePHP projects. Detects AI agent environments and replaces verbose PHPUnit, Pest, Paratest, PHPStan, Rector, and PHPCS output with compact structured JSON. Cleans CakePHP console output automatically with zero configuration.',
    link: '/Essentia/',
    name: 'Essentia',
    category: 'DevTools',
    githubUrl: 'https://github.com/crustum/essentia'
  },
  {
    title: 'Prompts Plugin',
    details: 'Laravel Prompts wrappers for CakePHP Console. Interactive CLI forms via Crustum/Prompts helpers, with native Windows ConsoleIo fallbacks when TTY prompts are unavailable.',
    link: '/Prompts/',
    name: 'Prompts',
    category: 'DevTools',
    githubUrl: 'https://github.com/Crustum/prompts'
  },
  {
    title: 'JsonSchema Plugin',
    details: 'Fluent JSON Schema builder for PHP. Describe structured inputs and outputs—especially tool and agent schemas—using a small expressive API under Crustum\\JsonSchema.',
    link: '/JsonSchema/',
    name: 'JsonSchema',
    category: 'AI',
    githubUrl: 'https://github.com/Crustum/json-schema'
  },
  {
    title: 'Saloon Plugin',
    details: 'Saloon v4 HTTP client integration for CakePHP 5. Object-oriented connectors and requests, Bake generators, testing helpers, caching, rate limiting, and CakePHP event bridges.',
    link: '/Saloon/',
    name: 'Saloon',
    category: 'HTTP',
    githubUrl: 'https://github.com/Crustum/saloon'
  },
  {
    title: 'BlazeCast Plugin',
    details: 'Self-hosted WebSocket server for CakePHP applications that implements the Pusher protocol. Enables real-time bidirectional communication with support for public, private, and presence channels, Redis PubSub for horizontal scaling, and seamless integration with Pusher JavaScript libraries and Laravel Echo.',
    link: '/BlazeCast/',
    name: 'BlazeCast',
    category: 'Realtime',
    githubUrl: 'https://github.com/crustum/blazecast'
  },
  {
    title: 'MercureBroadcasting Plugin',
    details: 'Mercure broadcaster driver for the CakePHP Broadcasting plugin. Provides Server-Sent Events (SSE) based broadcasting using the Mercure protocol.',
    link: '/MercureBroadcasting/',
    name: 'MercureBroadcasting',
    category: 'Realtime',
    githubUrl: 'https://github.com/crustum/mercure-broadcasting'
  },
  {
    title: 'Temporal Plugin',
    details: 'Workflow orchestration for CakePHP applications using Temporal. Build distributed, scalable, durable, and highly available workflows for asynchronous long-running business logic in microservice architectures.',
    link: '/Temporal/',
    name: 'Temporal',
    category: 'Jobs',
    githubUrl: 'https://github.com/Crustum/cakephp-temporal'
  },
  {
    title: 'OpenRouter Plugin',
    details: 'Easy-to-use interface for integrating OpenRouter into CakePHP applications. Unified interface for Large Language Models with type-safe DTOs for all API interactions including chat completions, streaming, tool calling, and more.',
    link: '/OpenRouter/',
    name: 'OpenRouter',
    category: 'AI',
    githubUrl: 'https://github.com/crustum/openrouter'
  },
  {
    title: 'PluginManifest Plugin',
    details: 'Plugin asset installation and publishing system for CakePHP 5.x. Standardized mechanism for plugins to distribute optional assets including configuration files, migrations, templates, and bootstrap code with smart duplicate detection.',
    link: '/PluginManifest/',
    name: 'PluginManifest',
    category: 'DevTools',
    githubUrl: 'https://github.com/crustum/PluginManifest'
  },
  {
    title: 'BatchQueue Plugin',
    details: 'Advanced job coordination system for CakePHP Queue. Handle parallel batches, sequential chains, saga compensation patterns, and dynamic workflow execution with proper failure handling.',
    link: '/BatchQueue/',
    name: 'BatchQueue',
    category: 'Jobs',
    githubUrl: 'https://github.com/crustum/batch-queue'
  },
  {
    title: 'Broadcasting Plugin',
    details: 'Real-time broadcasting system for CakePHP applications. WebSocket support, event broadcasting, and real-time communication with multiple driver support.',
    link: '/Broadcasting/',
    name: 'Broadcasting',
    category: 'Realtime',
    githubUrl: 'https://github.com/Crustum/Broadcasting'
  },
  {
    title: 'BroadcastingNotification Plugin',
    details: 'Integrated notification and broadcasting system combining real-time messaging with notification delivery for comprehensive communication solutions.',
    link: '/BroadcastingNotification/',
    name: 'BroadcastingNotification',
    category: 'Realtime',
    githubUrl: 'https://github.com/Crustum/BroadcastingNotification'
  },
  {
    title: 'Notification Plugin',
    details: 'Comprehensive notification system for CakePHP applications. Send emails, SMS, push notifications, and in-app alerts with flexible delivery channels and templating.',
    link: '/Notification/',
    name: 'Notification',
    category: 'Messaging',
    githubUrl: 'https://github.com/Crustum/Notification'
  },
  {
    title: 'NotificationUI Plugin',
    details: 'User interface components for notification management. Create beautiful notification displays, modals, and interactive notification centers.',
    link: '/NotificationUI/',
    name: 'NotificationUI',
    category: 'Frontend',
    githubUrl: 'https://github.com/Crustum/NotificationUI'
  },
  {
    title: 'RocketChatNotification Plugin',
    details: 'Seamless integration with RocketChat for team notifications. Send messages, alerts, and updates directly to RocketChat channels and users.',
    link: '/RocketChatNotification/',
    name: 'RocketChatNotification',
    category: 'Messaging',
    githubUrl: 'https://github.com/Crustum/RocketchatNotification'
  },
  {
    title: 'SevenNotification Plugin',
    details: 'SMS notification service integration using the 7SMS API. Send text messages and SMS alerts to users with reliable delivery tracking.',
    link: '/SevenNotification/',
    name: 'SevenNotification',
    category: 'Messaging',
    githubUrl: 'https://github.com/Crustum/SevenNotification'
  },
  {
    title: 'SlackNotification Plugin',
    details: 'Complete Slack integration for team notifications. Send messages, alerts, and rich formatted content to Slack channels and direct messages.',
    link: '/SlackNotification/',
    name: 'SlackNotification',
    category: 'Messaging',
    githubUrl: 'https://github.com/Crustum/SlackNotification'
  },
  {
    title: 'TelegramNotification Plugin',
    details: 'Telegram bot integration for notifications. Send messages, alerts, and media to Telegram channels and groups with advanced formatting support.',
    link: '/TelegramNotification/',
    name: 'TelegramNotification',
    category: 'Messaging',
    githubUrl: 'https://github.com/Crustum/TelegramNotification'
  }
]
