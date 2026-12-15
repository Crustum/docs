# CakePHP Panifex Plugin

<a name="introduction"></a>
## Introduction

The [CakePHP Panifex Plugin](https://github.com/crustum/panifex) is the autonomous coding-agent backend for CakePHP applications. It reads your codebase, edits files, runs tests, reviews pull requests, upgrades dependencies, and heals failed jobs — through an interactive terminal session, headless runs for CI, chat transports, and an MCP server, all with safety boundaries enforced in PHP.

<a name="installation"></a>
## Installation

You can install the CakePHP Panifex Plugin via Composer:

```shell
composer require crustum/panifex
```

> [!NOTE]
> This plugin should be registered in your `config/plugins.php` file.

```shell
bin/cake plugin load Crustum/Panifex
```

> [!TIP]
> **After the plugin registers itself**, it's recommended to install the configuration with the manifest system:

```shell
bin/cake manifest install --plugin Crustum/Panifex
```

The Panifex plugin will create the `config/panifex.php` configuration file where you may configure the provider, model, budgets, shell policy, and integrations. Additionally, it will copy the migrations to the application's migrations directory:

```shell
bin/cake migrations migrate
```

Alternatively, you can load the plugin in your `Application.php`:

```php
// In src/Application.php
public function bootstrap(): void
{
    parent::bootstrap();

    $this->addPlugin('Crustum/Panifex');
}
```

<a name="configuration"></a>
### Configuration

You may define your provider credentials in your application's `.env` file:

```ini
ANTHROPIC_API_KEY=
PANIFEX_PROVIDER=anthropic
PANIFEX_MODEL=claude-sonnet-4-6
PANIFEX_BUDGET=1.00
PANIFEX_MAX_STEPS=40
PANIFEX_SHELL=approve
```

The agent settings live in your application's `config/panifex.php` configuration file. Every value has a `PANIFEX_*` environment override, and the environment always wins over the file:

```php
return [
    'Panifex' => [
        'provider' => env('PANIFEX_PROVIDER', 'anthropic'),
        'model' => env('PANIFEX_MODEL', 'claude-sonnet-4-6'),
        'budget_usd' => env('PANIFEX_BUDGET', 1.00),
        'max_steps' => env('PANIFEX_MAX_STEPS', 40),

        'shell' => [
            'local' => env('PANIFEX_SHELL', 'approve'),
            'staging' => env('PANIFEX_SHELL', 'approve'),
            'production' => env('PANIFEX_SHELL', 'off'),
        ],

        'worktree' => [
            'local' => env('PANIFEX_WORKTREE', false),
            'staging' => env('PANIFEX_WORKTREE', false),
            'production' => env('PANIFEX_WORKTREE', true),
        ],
    ],
];
```

<a name="providers-and-models"></a>
### Providers and Models

Panifex runs on any provider configured in `crustum/cakephp-ai`, defaulting to Anthropic (Claude). Unknown models need explicit rates so the budget stays meaningful:

```ini
PANIFEX_PROVIDER=ollama
PANIFEX_MODEL=qwen3-coder
PANIFEX_PRICE_INPUT=0
PANIFEX_PRICE_OUTPUT=0
```

Extra models go under `Panifex.pricing.models` in `config/panifex.php`. You may switch the model for one session with `coder code --model=... [--provider=...]`, or mid-session with `/model`.

<a name="verifying-the-installation"></a>
### Verifying the Installation

To verify the package is correctly set up, use the `coder health` command. Run it after installation or when something is not working as expected:

```shell
bin/cake coder health
bin/cake coder health --probe-provider
```

It checks the plugin config, the provider and its API key, the git repository and its first commit, the `healing_logs` table when healing is enabled, and the status of the VCS, tracker, and Sentry integrations. The `--probe-provider` option makes one minimal live model request, catching an invalid or revoked key before your first session.

<a name="sessions"></a>
## Sessions

<a name="interactive-sessions"></a>
### Interactive Sessions

To start an interactive coding session, use the `coder code` command. It opens a REPL in your terminal that keeps full conversation history within the session:

```shell
bin/cake coder code
```

Type a task, follow up naturally, `exit` to end. Be specific ("add `published_at` to `Articles` with a finder and migration", not "add a feature"). Review with `git diff` after each task.

```text
Panifex Coder session started (model claude-sonnet-4-6, budget $1.00, shell approve)

What should I work on?
Add a slug field to the Articles table

  searching for Articles table
  reading src/Model/Table/ArticlesTable.php
  creating config/Migrations/20240101_AddSlugToArticles.php
  File saved
  editing src/Model/Table/ArticlesTable.php
  File saved
  running tests
  Done

Migration created, validation updated, and all tests pass.
```

The command accepts `--session` to resume a named session, `--model` / `--provider` to override the model for one run, and `--plan` for plan-first sessions. A single Ctrl+C stops cleanly between steps instead of killing the process mid-turn.

<a name="shell-modes"></a>
### Shell Modes

The `--shell` option overrides the configured shell mode for one session without touching config or env:

```shell
bin/cake coder code --shell=off    # read-only exploration, nothing executes
bin/cake coder code --off          # shorthand
bin/cake coder code --shell=approve
bin/cake coder code --approve      # shorthand
bin/cake coder code --shell=allowlist
bin/cake coder code --allowlist    # shorthand
bin/cake coder code --shell=yolo   # no restrictions, no prompts — trusted only
bin/cake coder code --yolo         # shorthand
```

| Mode | Meaning |
|---|---|
| `off` | `RunShell` refuses everything. Use it for questions and exploration. |
| `allowlist` | Only commands whose first token is in `shell_allowlist` (`composer`, `npm`, `bin/cake`) run. |
| `approve` | Every command shows a confirmation prompt (the default outside production). |
| `yolo` | Runs anything with no prompt. Trusted environments only. |

The flag is session-scoped and never persists to config. `coder run`, `coder fix`, and `coder respond` accept the same `--shell` overrides.

`RunCake` is additionally gated by the environment-aware `cake_allowlist` (locally: `bake`, `migrations`, `seeds`, `cache`, `routes`, `test`; production narrows to `routes`), and entries in `cake_destructive` (such as `migrations rollback`) always require an interactive confirmation even when allowlisted.

<a name="worktree-mode"></a>
### Worktree Mode

Worktree mode runs the agent against an isolated git worktree instead of your live files. All edits land in a temp directory; nothing touches your working tree until you open a PR.

```shell
bin/cake coder code --worktree      # force on for this session
bin/cake coder code --no-worktree   # force off for this session
```

Production environments default to worktree on. Worktrees are cleaned up when the session ends; `bin/cake coder prune` removes leftovers from interrupted sessions (`--dry-run` previews).

<a name="plan-mode"></a>
### Plan Mode

Have the agent think before it touches anything. In plan mode a read-only planning agent investigates the codebase and streams a numbered implementation plan: files, changes, risks. Nothing is edited until you approve it.

```shell
bin/cake coder code --plan     # every task plans first
```

Or plan a single task from inside the REPL:

```text
/plan add soft deletes to the Articles table
```

After the plan streams you choose: **Execute** (the coding agent follows the approved plan), **Revise** (describe what to change; the planner tries again), or **Cancel**. One approval replaces a session of per-edit vigilance.

<a name="slash-commands"></a>
### Slash Commands

The prompt understands commands. Type `/` to autocomplete them:

| Command | What it does |
|---|---|
| `/plan TASK` | Plan first, edit only after your approval |
| `/model` | Switch the model mid-session — no name shows a picker with known models and per-MTok rates |
| `/compact` | Summarize older session history to free context |
| `/clear` | Forget the session history entirely |
| `/sessions` | List saved sessions and how to resume them |
| `/raw` | Toggle markdown tables between drawn and literal |
| `/save NAME` | Save your last prompt as a project command |
| `/edit` | Open a project command in EDITOR |
| `/forget NAME` | Delete a project command |
| `/help` | List all commands, including your project's own |
| `/NAME args` | Run a project command from `.panifex/commands` |

<a name="project-commands"></a>
### Project Commands

Reusable prompts your whole team shares, checked into the repo under `.panifex/commands/*.md` in the workspace root. Drop a markdown file in and its name becomes a command:

```markdown
<!-- .panifex/commands/deploy-check.md -->
Review everything changed since the last tag for deploy risk: migrations that
lock tables, config that needs new env vars, breaking API changes. Focus on: $ARGUMENTS
```

```text
/deploy-check the billing module
```

`$ARGUMENTS` is replaced with whatever follows the command name. Project commands work headlessly too: `bin/cake coder run "/deploy-check the billing module"`.

<a name="session-memory"></a>
### Session Memory

`Panifex.memory` (`PANIFEX_MEMORY`) controls transcript persistence: `file` (default) resumes the transcript on the next run, `db` shares the session across transports, `none` starts fresh every time. `--session=name` keeps separate histories; `/sessions` lists them.

Long sessions re-send their whole history every turn. When the conversation exceeds the compaction threshold (default 60000 chars), Panifex summarizes older exchanges and keeps the last few messages verbatim, automatically. `/compact` forces it; `/clear` starts fresh. Tune it via `Panifex.compaction` (`threshold_chars`, `keep_recent`).

<a name="project-instructions"></a>
### Project Instructions

Every agent loads project instructions from the workspace root: `panifex.md` first, then `AGENTS.md`, then `CLAUDE.md`. Scaffold a starter file with `bin/cake coder init` (`--force` to overwrite): conventions, boundaries, gotchas. Instructions guide the agent but never override the safety layer.

<a name="application-map"></a>
### Application Map

The agent runs inside the booted app, so it asks the framework instead of guessing from files. Tier one is an index in every system prompt (one line per table plus route count); detail comes on demand via the `DescribeTables` / `DescribeRoute` tools or the `coder map` command:

```shell
bin/cake coder map                  # index
bin/cake coder map Articles         # one table in full
bin/cake coder map --all            # everything
bin/cake coder map --route=articles.view  # middleware, bindings, rules, auth
bin/cake coder map --fresh          # rebuild cache
bin/cake coder map --plain          # exactly what the agent sees, uncoloured
```

Real columns and types off the live connection, casts, finders, behaviors, routes with expanded middleware. Schema and metadata only, never rows. Useful for warming the cache in CI.

<a name="headless-runs"></a>
### Headless Runs

`coder code` requires an interactive TTY. For pipes, CI jobs, and cron, use `coder run` instead — the same agent, the same tools, and the same safety layer, run once to completion:

```shell
bin/cake coder run "Add an active finder to the Articles table and a test for it"
```

Use the `--output=json` option to print one machine-readable JSON document on stdout. Diagnostics go to stderr, so you may pipe stdout straight into `jq`:

```shell
bin/cake coder run "Fix the failing Articles test" --output=json | jq -r '.pr_url'
```

| Option | What it does |
|---|---|
| `--output=text\|json` | Result format |
| `--session=name` | Join a named session instead of running anonymously |
| `--budget=...` | Override the spend limit in USD for this run |
| `--model=...` / `--provider=...` | Override the model or provider for this run |
| `--max-steps=...` | Stop after this many tool calls |
| `--yes` | Approve confirmations automatically instead of denying them |
| `--fail-on-denied` | Exit non-zero if any confirmation was auto-denied |
| `--shell=...` | Override the shell mode (`off`, `allowlist`, `approve`, `yolo`) |
| `--worktree` / `--no-worktree` | Force worktree isolation on or off |

The command exits with a structured code:

| Code | Meaning |
|---|---|
| `0` | Completed |
| `1` | Agent or provider error, or an invalid option |
| `2` | Stopped — the spend limit was reached |
| `3` | A confirmation was auto-denied (only with `--fail-on-denied`) |
| `4` | Hit the step ceiling without finishing |

With no interactive user there is nobody to confirm, so confirmation-gated operations are denied unless `--yes` is passed. That is a deliberate choice to make about unattended runs.

<a name="focused-sessions"></a>
### Focused Sessions

For single-purpose work, use the focused commands instead of the general session. Each runs a purpose-built agent:

```shell
# Fix an exception: loads context from Sentry, an issue, or a pasted exception
bin/cake coder fix --sentry=ABC123
bin/cake coder fix --issue=42
bin/cake coder fix "The ArticlesController::view returns 500 when slug is null"

# Explain a file, class, or method in plain English
bin/cake coder explain src/Service/BillingService.php
bin/cake coder explain src/Service/BillingService.php --method=charge

# Generate tests for a class or method
bin/cake coder test src/Model/Table/ArticlesTable.php
bin/cake coder test src/Model/Table/ArticlesTable.php --method=findPublished
bin/cake coder test src/Controller/ArticlesController.php --feature
bin/cake coder test src/Service/BillingService.php --unit

# Onboard a new developer: a guided, read-only tour, then Q&A
bin/cake coder onboard
bin/cake coder onboard --focus=src/Billing
bin/cake coder onboard --write docs/ONBOARDING.md
bin/cake coder onboard --ask
```

`coder fix` accepts the same `--shell`, `--worktree`, and `--no-worktree` overrides as `coder code`. `coder onboard --write` saves the tour as markdown and works without a terminal, for CI and cron.

<a name="code-review"></a>
## Code Review

To review your changes, use the `coder review` command. It feeds your git diff to a read-only review agent that reads the surrounding codebase for context, then surfaces findings grouped by file:

```shell
# Review everything since your last commit (staged + unstaged)
bin/cake coder review

# Review only staged changes
bin/cake coder review --staged

# PR-style review — your branch vs. another branch
bin/cake coder review --against=main

# Tell the agent what to prioritise
bin/cake coder review --against=main --focus=security,performance

# Review a pull request (diff fetched via the VCS API)
bin/cake coder review --pr=42

# ...and post the findings back to the PR as inline review comments
bin/cake coder review --pr=42 --comment
```

| Option | What it does |
|---|---|
| `--staged` | Review only staged changes (`git diff --staged`) |
| `--against=branch` | Review everything not yet in the given branch |
| `--pr=N` | Review a pull / merge request by number |
| `--full` | Review the whole PR even when Panifex reviewed it before (requires `--pr`) |
| `--comment` | Post findings as inline review comments (requires `--pr`) |
| `--fail-on=level` | Exit non-zero when findings at or above this severity exist: `critical`, `warning`, `suggestion` |
| `--focus=...` | Comma-separated focus areas: `bugs`, `security`, `performance`, `tests` |

To answer review comments on a pull request, use the `coder respond` command — it applies the requested change and replies in the thread:

```shell
bin/cake coder respond --pr=42 --comment-id=123 --comment-type=review
```

`coder respond` accepts `--output=text|json` (with `--defer-reply` the reply is returned in JSON for another service to publish), `--budget`, `--max-steps`, `--yes`, and the `--shell` overrides.

<a name="upgrades"></a>
## Upgrades

To upgrade a Composer package across a major version, use the `coder upgrade` command. It works through a fixed playbook — audit, plan, resolve, fix, verify — and delivers one reviewable pull request per package:

```shell
# What could be upgraded, and what blocks each one? Deterministic, no AI involved.
bin/cake coder upgrade --audit

# Same audit, mirrored to a tracker issue — built for the scheduler
bin/cake coder upgrade --audit --issue

# Upgrade one package across a major version
bin/cake coder upgrade cakephp/cakephp

# Upgrade several — sequential isolated sessions, one PR each
bin/cake coder upgrade cakephp/cakephp phpunit/phpunit

# No package? Multi-select from the audit interactively.
bin/cake coder upgrade
```

| Option | What it does |
|---|---|
| `--audit` | Print available major upgrades instead of running a session |
| `--issue` | Sync the audit result to an issue (with `--audit`) |
| `--headless` | Run an unattended upgrade (no prompts); requires explicit packages |
| `--output=text\|json` | Headless report format |
| `--budget=...` | Per-session USD budget cap |
| `--max-steps=...` | Cap on tool calls per session |
| `--ref-issue=N` | Issue number to reference in the headless PR body |
| `--provider=...` / `--model=...` | Override the provider or model |
| `--shell=...` | Shell execution mode, with `--off` / `--allowlist` / `--approve` / `--yolo` shortcuts |
| `--worktree` / `--no-worktree` | Force worktree isolation on or off |

What makes it safe: the whole upgrade happens in an isolated git worktree, so a failed resolution can never leave the live checkout broken; every Composer mutation runs with lifecycle scripts disabled until a human approves them; and the final summary says what the test suite did not exercise rather than declaring the upgrade safe on a thin run. Major upgrades are long sessions — consider raising the budget beyond the default before starting one.

<a name="tools"></a>
## Tools

The agent works through 33 built-in tools. A tool runs real PHP in your application and its return value feeds back into the agent's next step. All file reads happen in-process; everything that executes code runs as a subprocess, so a broken generated file cannot crash the agent session.

<a name="tools-filesystem"></a>
### Filesystem

| Tool | What it does |
|---|---|
| `ReadFile` | Read a text file, or a range of lines from it. Binary files are refused; very large reads are truncated. |
| `Glob` | List files matching a pattern. Protected paths are excluded; dependency and build directories are skipped. |
| `SearchCode` | Grep-style search returning file, line, and snippet, capped at 50 results. |
| `EditFile` | Replace an exact, unique string (`old_str` must appear exactly once or the edit is refused). Read the file first. |
| `WriteFile` | Create a new file. Refuses when the path already exists — creation and modification are separate tools so the agent cannot overwrite by meaning to create. |

<a name="tools-execution"></a>
### Execution

| Tool | What it does |
|---|---|
| `RunCake` | Run a `bin/cake` console command as a subprocess, gated by the Cake allowlists. Returns stdout on success, exit code plus stderr on failure. |
| `RunTests` | Run the test suite (prefers the project's `composer test` script, then Pest, then PHPUnit) and return a structured summary: pass/fail counts with `file:line` failures, not the raw log. |
| `RunPhpstan` | Run PHPStan and return the findings. No-ops gracefully when PHPStan is not installed. |
| `RunCodingStyle` | Format PHP files with the CakePHP coding standard. Called before finishing a task. |
| `RunShell` | Run an arbitrary shell command, governed by the shell mode. Prefer `RunCake`, `RunTests`, or `RunComposer` for framework operations. |
| `RunComposer` | Run a Composer subcommand. Read-only subcommands run freely; mutations always run with `--no-scripts`. |
| `ReadPackageDocs` | Read an installed package's upgrade guide, changelog, or `composer.json` from `vendor/` — a docs-only carve-out of the `vendor/*` protected path. Used by `coder upgrade`. |

<a name="tools-database"></a>
### Database and Routes

| Tool | What it does |
|---|---|
| `QueryDatabase` | Run a read-only `SELECT` against the default connection, returned as JSON and capped at 100 rows. Anything that is not a `SELECT` is refused in PHP. |
| `MutateDatabase` | The one guarded write: a single `UPDATE`, `INSERT`, or `DELETE` inside a transaction, committed only after a human confirms the exact affected-row count. Off by default. |
| `DescribeTables` | Real columns and types off the live connection, casts, finders, behaviors, and associations for one table, or the full index with no argument. |
| `DescribeSchema` | Raw schema off the live connection: tables, columns, types, indexes, and foreign keys. Authoritative where a migration file is not. |
| `ListRoutes` | Registered routes with method, URI, name, and action. Pass a URL to resolve one path to its handler. |
| `DescribeRoute` | One route as the framework resolved it: middleware stack, bindings, validation rules, authorization. |
| `AppInfo` | The application stack: CakePHP and PHP versions plus notable installed packages. |
| `GitDiff` | A diff: staged, a specific commit, a branch range, or a path. |
| `ReadLog` | The last lines of the application log, with an optional filter string. |

<a name="tools-hosting"></a>
### Hosting and Issues

| Tool | What it does |
|---|---|
| `ReadSentryIssue` | A Sentry issue by ID: exception, stacktrace, breadcrumbs, request context. No-ops gracefully without Sentry credentials. |
| `ReadSpeculumEntry` | Speculum exception entries, or one failed job by UUID. No-ops gracefully when Speculum is not installed. |
| `ReadIssue` | A tracker issue by number: title, body, labels, comments. Omit the number to list recent open issues. No-ops gracefully without tracker credentials. |
| `CreateIssue` | Open a new tracker issue. |
| `AddIssueComment` | Comment on a tracker issue, optionally replying to an existing comment. |
| `ReadPullRequest` | A pull / merge request by number: title, body, branch, base, state, author, comments. Use this (not `ReadIssue`) when the branch name is needed. |
| `CreatePullRequest` | Create a branch, commit the listed files, push, and open the request — after confirming with the user. Runs a red-green test proof first when the change adds tests. |
| `CommitAndPush` | Follow-up commits to an existing PR branch without checking it out. |

Issue bodies and comments are untrusted input; treat them that way. See [Safety](#safety).

<a name="tools-interaction"></a>
### Interaction and Delegation

| Tool | What it does |
|---|---|
| `AskUser` | Present a select or multiselect prompt and return the choice — instead of writing options in response text. |
| `ConfirmAction` | Confirm before a destructive or irreversible operation. Returns `confirmed` or `cancelled`. |
| `Delegate` | Run a self-contained task in a subagent with its own fresh context and return only its final report. Present only when `Panifex.subagents` is non-empty. |

`ShieldedTool` and `EventedTool` are wrappers, not standalone tools: the first runs a tool behind the guard pack, the second dispatches the tool lifecycle events around it.

<a name="restricting-the-toolset"></a>
### Restricting the Toolset

You may restrict the coding agent's toolset with the `Panifex.tools` allowlist (tool class base names). `null` means all tools:

```php
return [
    'Panifex' => [
        'tools' => ['ReadFile', 'EditFile', 'RunTests'],
    ],
];
```

Measure the cost and fix-rate trade-off of any toolset with `coder eval --agent`.

<a name="custom-tools"></a>
### Custom Tools

Tools may be used to give agents additional functionality. Custom tools may be scaffolded with the `bake` command:

```shell
bin/cake bake coder tool ResendInvoice
```

Each tool defines a `description()` (what it does), a `schema()` (its arguments), and a `handle()` (what it runs). Once defined, return it from any agent's `tools()` method. Before enabling general database writes, consider a purpose-built tool for the change you actually want — narrower than arbitrary SQL, going through the same hooks, events, and budget as every other tool.

<a name="subagents"></a>
### Subagents

Agents the coding agent may delegate to via the `Delegate` tool, each in its own fresh context. Panifex ships two and you may add your own under `Panifex.subagents`; set it to `[]` to remove `Delegate` entirely:

```php
return [
    'Panifex' => [
        'subagents' => [
            'explorer' => [
                'agent' => \Crustum\Panifex\Agent\ExplorerAgent::class,
                'description' => 'Read-only codebase exploration...',
            ],
            'test-writer' => [
                'agent' => \Crustum\Panifex\Agent\TestWriterAgent::class,
                'description' => 'Writes a Pest test file...',
            ],
        ],
    ],
];
```

Custom coding agents may be scaffolded with `bin/cake bake coder agent` (`--full` for a full implementation instead of extending the default agent).

<a name="safety"></a>
## Safety

Panifex's safety layer is enforced in PHP, not by prompting the model:

- **Protected paths** — file tools cannot read or write `.env`, `.env.*`, `storage/*`, `vendor/*`, or `.git/` by default. No wording in a prompt makes `ReadFile` return your `.env`.
- **Unstaged edits** — in standard mode all file changes are left unstaged. Review with `git diff`; discard with `git checkout -- .`.
- **Worktree isolation** — in worktree mode all edits go to a temp copy of the repo. Live files are untouched until you open a PR.
- **Environment-aware defaults** — production defaults to `shell: off` and `worktree: on`, and the CakePHP allowlist narrows to `routes` there. All enforced in PHP, not via prompting.
- **Allowlist-gated commands** — `RunCake` and `RunTests` check the allowlist for the current environment before executing. Destructive commands require an interactive confirmation even when allowlisted.
- **Budget cap** — the session aborts once estimated spend exceeds `budget_usd`.
- **Subprocess isolation** — `RunCake`, `RunTests`, `RunCodingStyle`, and `RunShell` all run as child processes. A broken generated file cannot crash the session.
- **Context guards** — any single tool result is capped (48000 chars) and each turn has a total context cap (600000 chars); further tool calls are refused past it.

> [!WARNING]
> The agent runs with your user's privileges, so in-process guards cannot contain executed code the way OS-level isolation can. An agent that can write code **and** trigger its execution can reach anything your user can without ever calling `ReadFile` on a protected path. The guards stop honest mistakes and the accidental blast radius of a confused agent — the overwhelming majority of what actually goes wrong. They do not stop a determined or prompt-injected agent. Run untrusted-input paths (`coder fix`, `coder respond`, self-healing) in CI or a container with scoped, throwaway credentials.

<a name="database-writes"></a>
### Database Writes

`QueryDatabase` is read-only, and that is not a configuration choice. The reason is an asymmetry worth stating plainly: files are in git, so a bad edit is `git checkout`. Rows are not. A wrong `WHERE` on an `UPDATE` is a restore-from-backup.

If you do want general writes, turn on `MutateDatabase`:

```php
return [
    'Panifex' => [
        'database' => [
            'mutations' => env('PANIFEX_DB_MUTATIONS', false),
            'environments' => ['local'],
            'max_rows' => env('PANIFEX_DB_MUTATION_MAX_ROWS', 100),
        ],
    ],
];
```

What it enforces, all in PHP: one statement (`UPDATE`, `INSERT`, or `DELETE` only — chained statements and DDL are refused); a `WHERE` clause on every `UPDATE` and `DELETE`; a transaction you get to veto (the statement runs, the exact affected row count comes back from the statement itself, and you see that number before anything is committed — decline and it rolls back); a row ceiling (anything over `max_rows` is rolled back rather than offered for confirmation); a second lock on environment (`environments` defaults to `local`, so the flag alone cannot arm production). With no interactive user (`coder run`, the healer, MCP) there is nobody to confirm, so the change is rolled back. `coder run --yes` approves automatically — a deliberate choice to make about unattended data changes.

<a name="guard-pack"></a>
### Guard Pack

Panifex ships optional first-party hooks that block the concrete exfiltration paths. Print the recommended registration with:

```shell
bin/cake coder install guard
```

It prints `pre_tool` hook entries to add under `Panifex.hooks`: a **secret-exfiltration guard** (on file-write tools), a **network-exfiltration guard** (on file-write and shell tools; mode `block` by default, `confirm`, or `off`), and a **composer-script guard** (on `RunShell`, since Composer scripts are arbitrary project PHP). Tune each via `Panifex.guard` (`secrets`, `network`, `composer_scripts`) and extend the secret patterns with `Panifex.guard.secret_patterns`. The guard pack raises the cost of the known paths but sits below OS-level isolation, never in place of it.

<a name="injection-shield"></a>
### Injection Shield

The guards above defend the outbound paths: code the agent writes. The inbound threat is prompt injection through the untrusted text the agent reads — a crafted exception message, an issue body, a PR comment. The injection shield (experimental, off by default) screens the untrusted readers (`ReadSentryIssue`, `ReadIssue`, `ReadPullRequest`) with a cheap classifier model. Flagged content is returned fenced and labelled as untrusted data the agent must not obey — reframed, not blocked. Enable it in `config/panifex.php`:

```php
return [
    'Panifex' => [
        'guard' => [
            'injection_classifier' => [
                'enabled' => env('PANIFEX_GUARD_INJECTION', false),
                'provider' => env('PANIFEX_GUARD_INJECTION_PROVIDER'),
                'model' => env('PANIFEX_GUARD_INJECTION_MODEL'),
            ],
        ],
    ],
];
```

It costs one cheap model call per untrusted read and fails open. Defense-in-depth, still below OS isolation.

<a name="self-healing"></a>
## Self-Healing

When enabled, a failed queue job triggers the healer: it patches the code in an isolated worktree, verifies with tests, then opens a PR (`mode=pr`) or merges back (`mode=patch`):

```php
return [
    'Panifex' => [
        'healing' => [
            'enabled' => env('PANIFEX_HEALING_ENABLED', false),
            'mode' => env('PANIFEX_HEALING_MODE', 'pr'),
            'queue' => env('PANIFEX_HEALING_QUEUE', 'healer'),
            'threshold' => (int) env('PANIFEX_HEALING_THRESHOLD', 1),
            'branch_prefix' => env('PANIFEX_HEALING_BRANCH_PREFIX', 'panifex/heal-'),
            'base_branch' => env('PANIFEX_HEALING_BASE_BRANCH', 'main'),
        ],
    ],
];
```

Verification and blast-radius caps: `baseline` gates on new failures rather than a fully green suite; `static_analysis` runs PHPStan over changed files; `max_files` (20) and `max_diff_lines` (400) bound the change; `protected_from_healing` blocks modifying paths such as `config/*` and `composer.json` (adding a migration is still allowed).

To inspect the audit log and retry attempts, use the `coder healing_log` and `coder replay` commands:

```shell
bin/cake coder healing_log --type=job --outcome=pr_opened --limit=20
bin/cake coder replay                       # re-dispatch the most recent attempt
bin/cake coder replay --id=7                # ...a specific log entry by ID
bin/cake coder replay --class=App\Job\BillingJob  # ...the last attempt for a job class
```

<a name="chat-connections"></a>
## Chat Connections

Four ways to drive the same agent without a terminal: the browser remote UI, Telegram, Slack, and Rocket.Chat. All four reuse the same harness (same agent, same tools, same safety layer, same persistent sessions), and all treat their allowlist as the whole security model.

The browser remote UI replaces the terminal with a web page. Run it, scan the QR code printed in your terminal, and your phone is a remote control for the agent — including answering its approval prompts:

```shell
bin/cake coder remote --host=0.0.0.0
```

| Option | What it does |
|---|---|
| `--host` | Interface the HTTP server binds to (default `0.0.0.0`, all interfaces; use `127.0.0.1` to stay on one machine) |
| `--advertise-host` | Host placed in the pairing URL when auto-detection picks the wrong adapter (Docker bridges, VPN tunnels) |
| `--port` | Port to bind to (default `8787`) |
| `--public-url` | External URL in pairing QR codes when a reverse proxy fronts the private bind address |
| `--session` | Session name used to persist and resume history |
| `--agent` | Fully-qualified class name of an alternative coding agent to run |

Pairing links are single-use and sessions die with the process. Unanswered approval questions time out to a denial, never an approval. Treat the endpoint with SSH-grade caution: never expose it on plain HTTP over the public internet.

The chat transports work over outbound-only polling, so a laptop behind NAT with no public URL can be driven from anywhere. Pairing prints the id to allowlist, then the session stays in the foreground like `coder code`:

```shell
bin/cake coder telegram --pair    # print your chat id, then store it in PANIFEX_TELEGRAM_CHATS
bin/cake coder telegram
bin/cake coder telegram --session=billing
bin/cake coder slack --pair
bin/cake coder slack
bin/cake coder rocketchat --pair
bin/cake coder rocketchat
```

Each transport accepts `--session` to run a named conversation and `--if-configured` to exit quietly instead of failing when its tokens are not set — useful for shared boot scripts.

<a name="mcp-server"></a>
## MCP Server

Panifex tools are not only for Panifex agents. The MCP server exposes them over the Model Context Protocol over stdio, so any MCP client can use CakePHP-aware tools against your application with the same safety layer enforced in PHP. The plugin registers the `panifex` server with the MCP plugin on bootstrap:

```shell
bin/cake mcp start panifex
```

Register it with Claude Code from your application directory:

```shell
claude mcp add panifex -- bin/cake mcp start panifex
```

The default served set (`Panifex.mcp.tools`) is 16 read, inspect, and analysis tools — no file writes, no shell:

| Tool | What the client gets |
|---|---|
| `ReadFile` | A text file, or a line range — the client's window into your code |
| `Glob` | Files matching a pattern (protected paths excluded) |
| `SearchCode` | Grep-style search returning file, line, and snippet |
| `GitDiff` | Staged, committed, or ranged diffs |
| `ListRoutes` | Registered routes with method, URI, name, and action |
| `DescribeRoute` | One route as the framework resolved it |
| `DescribeTables` | Real columns, casts, finders, and associations — schema answers without reading files |
| `DescribeSchema` | Raw tables, columns, types, indexes, and foreign keys |
| `QueryDatabase` | Read-only `SELECT`, capped at 100 rows |
| `MutateDatabase` | Guarded single write — same confirmation rules; rolls back with no human to confirm |
| `ReadLog` | Last lines of the application log |
| `ReadSpeculumEntry` | Speculum exception entries for the failing code under discussion |
| `ReadSentryIssue` | Sentry issue with exception, stacktrace, and context |
| `ReadIssue` | Tracker issue with title, body, labels, and comments |
| `ReadPullRequest` | Pull / merge request with branch, state, and review comments |
| `RunPhpstan` / `RunTests` | Findings and test summaries, so the client verifies its own edits |

Add write tools (`EditFile`, `WriteFile`, `RunCodingStyle`) to `Panifex.mcp.tools` only when you trust the connected client. Interactive tools (`AskUser`, `ConfirmAction`) are refused outright — an MCP client has no terminal to answer their prompts. Hooks do not apply to tools served over MCP; the guard pack still does.

<a name="evals"></a>
## Evals

To benchmark the agent against seeded bugs plus your own cases — fix rate, false-fix rate, tokens, and cost — use the `coder eval` command. User cases live under `PANIFEX_EVALS_PATH` (default `evals/` in the application root) and override built-in cases with a matching id:

```shell
bin/cake coder eval
bin/cake coder eval --case=slug-migration --repeat=5
bin/cake coder eval --agent=lean --json --budget=0.50
```

| Option | What it does |
|---|---|
| `--case=...` | Run only these case ids (repeatable). Default: all. |
| `--budget=...` | Per-case USD budget (default `0.50`) |
| `--model=...` / `--provider=...` | Model or provider to run the cases on |
| `--agent=...` | Agent to benchmark: `lean`, `default`, or a coding-agent class |
| `--no-cache` | Disable prompt caching for the run (to measure its effect) |
| `--json` | Emit the report as JSON |
| `--keep` | Leave each case directory in place so the produced code can be read |
| `--repeat=N` | Run every case N times and report rates, not verdicts |

Scaffold a new case with `bin/cake bake coder eval` (`--force` to overwrite).

<a name="utility-commands"></a>
## Utility Commands

| Command | What it does |
|---|---|
| `coder init` | Generate a starter `panifex.md` by scanning your project (`--force` to overwrite) |
| `coder map` | Show the application map: index, one table, `--all`, `--route=`, `--plain`, `--fresh` |
| `coder health` | Verify config, provider key, git state, and integrations (`--probe-provider` for a live check) |
| `coder install` | One-command installers: `remote`, `review`, `eval-ci`, `guard` (plus `stubs`, `migrate` options) |
| `coder prune` | Remove worktrees left by interrupted sessions (`--dry-run` previews) |
| `coder healing_log` | Show the self-healing audit log, filterable by type, outcome, and limit |
| `coder replay` | Re-dispatch a previous healing attempt, by recency, job class, or log ID |
| `coder gitlab_test` | Diagnose GitLab wiring: which token resolves and whether the API accepts it |

<a name="events"></a>
## Events

Panifex dispatches session lifecycle events that your application may listen for:

```php
use Crustum\Panifex\Event\SessionStartedEvent;
use Crustum\Panifex\Event\SessionEndedEvent;
use Crustum\Panifex\Event\ToolCallingEvent;
use Crustum\Panifex\Event\ToolCalledEvent;

// SessionStartedEvent: command, provider, model...
// SessionEndedEvent: input/output tokens, estimated cost...
// ToolCallingEvent / ToolCalledEvent: every tool invocation, before and after...
```

Failed background work surfaces as `JobFailedEvent` and `ScheduledTaskFailedEvent` — the entry points the self-healer listens to.

Deterministic policy around tool execution belongs in `Panifex.hooks` (`pre_tool`, `post_tool`, `session_start`, `session_end`), where each entry runs a shell script (`run`, with an optional tool-name `match` and `timeout`) or an invokable hook class (`using`). Print the recommended guard-pack registration with:

```shell
bin/cake coder install guard
```

<a name="troubleshooting"></a>
## Troubleshooting

`coder code` needs an interactive TTY. For pipes, CI jobs, and cron, use `coder run` instead.

Session aborted past the budget: raise `PANIFEX_BUDGET` (the default is intentionally conservative), or pass a higher `--budget` for one run.

`Path ... is outside the workspace root`: the agent tried to access a file outside the configured workspace (defaults to the app root). For monorepos or non-standard layouts, set `workspace` in `config/panifex.php`.

`Path ... matches protected pattern`: the agent tried to read or write a protected file (`.env`, `vendor/`, and friends). This is intentional. To unblock a path, remove or narrow the relevant `protected_paths` pattern.

`old_str not found` / `old_str appears N times`: the agent is editing from a stale read. Tell it to read the file again before editing.

PHPStan or style tool missing: install them as dev dependencies in the host app; the corresponding tools no-op gracefully until then.

Tests fail during a session: this is expected behaviour. The agent reads the failures and attempts the fix; when it gets stuck, paste the meaning of the failure as your next message.

Heal branch pushed but no PR opened: Panifex could not find a VCS token. Check the resolution order: token in env, then the `gh` CLI, then `Panifex.credentials` in config.

Provider 401: a missing key is caught before the request, so a 401 usually means the key exists but is wrong or revoked. Verify it with `coder health --probe-provider`.

<a name="limitations"></a>
## Limitations

Things Panifex cannot do: no internet access (workspace files only); text-only reads (binaries refused); no auto-commit or push in standard mode (edits stay unstaged; pushes go through `CreatePullRequest` / `CommitAndPush` behind confirmation); history persists as text (tool outputs are not replayed — the agent re-reads what it needs; `memory=none` starts fresh every time); budgets estimated, not exact (token counts times approximate per-model pricing); tests need a working environment (databases and services must be running before starting a session).

This tool modifies your codebase and runs commands. Always run it inside a committed git working tree so you have a clear undo path (`git checkout -- .`).
