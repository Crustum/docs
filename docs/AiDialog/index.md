# CakePHP AiDialog Plugin

<a name="introduction"></a>
## Introduction

The **CakePHP AiDialog** plugin (`crustum/cakephp-ai-dialog`) provides a unified API for building chat bots. Bots are registered once with `BotRegistrar`, and each driver handles webhooks, threads, and message formats.

Drivers cover Slack, Slack Socket Mode, Telegram, Telegram polling, GitHub, GitLab, RocketChat webhook and socket, Teams, web pages through the `web` driver, and the terminal.

Shared transport lives in `crustum/ai-interaction`. AiDialog owns bot registration, threads, and callbacks. Cards, Markdown, and slash commands are shared through the transport layer.

```php
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Markdown;
```

A bot answers through either an AI agent from `crustum/cakephp-ai` (agent bot) or a PHP handler (handler bot), and an agent bot can also pair with a handler. For agent bots, AiDialog manages conversation memory, typing indicators, tools, and tool approvals while the agent answers.

<a name="installation"></a>
## Installation

Requires PHP 8.4+. You can install the CakePHP AiDialog Plugin via Composer:

```shell
composer require crustum/cakephp-ai-dialog
```

> [!NOTE]
> This plugin should be registered in your `config/plugins.php` file.

```shell
bin/cake plugin load Crustum/AiDialog
```

> [!TIP]
> **After the plugin registers itself**, it's recommended to install the configuration with the manifest system:

```shell
bin/cake manifest install --plugin Crustum/AiDialog
```

The manifest publishes the `config/ai_dialog.php` configuration file. It also copies the plugin migrations. Migrate to create the thread and message tables:

```shell
bin/cake migrations migrate
```

Created tables:

| Table | Holds |
| --- | --- |
| `ai_dialog_threads` | Threads |
| `ai_dialog_messages` | Messages |
| `ai_dialog_runs` | Web runs |
| `ai_dialog_thread_events` | Thread events |
| `ai_dialog_linked_accounts` | Linked accounts |

Scaffold the assistant bot and web chat with the installer:

```shell
bin/cake ai-dialog install

bin/cake ai-dialog install --without-web --without-node --force
```

See `ai-dialog install --help` for scaffold options, including migration prompts, manifest assets, and target path. The web scaffold requires Vue or React plus the matching `@inertiajs/*` adapter.

Alternatively, you can load the plugin in your `Application.php`:

```php
// In src/Application.php
public function bootstrap(): void
{
    parent::bootstrap();

    $this->addPlugin('Crustum/AiDialog');
}
```

Generate bots with `bake`:

```shell
bin/cake bake bot DeployBot

bin/cake bake bot SupportAgent --agent
```

Register them with `BotRegistrar` in your application bootstrap (see Defining Bots).

The `SupportAgent` uses the AI plugin default provider, so add your provider credentials to `.env`:

```ini
OPENAI_API_KEY=
```

Test the `assistant` bot in your terminal:

```shell
bin/cake ai-dialog chat assistant
```

> [!WARNING]
> Bots reply while a queue worker is running. Terminal chat runs in-process.

<a name="configuration"></a>
### Configuration

AiDialog keeps its settings in `config/ai_dialog.php`. Its `connections` array pairs each driver with the credentials for a single platform account, and its `drivers` array maps driver names to driver classes. Both arrays ship empty. The host owns them:

```php
'connections' => [
    'slack' => [
        'driver' => 'slack',
        'bot_token' => env('SLACK_BOT_TOKEN'),
        'webhook_secret' => env('SLACK_WEBHOOK_SECRET'),
    ],

    'telegram' => [
        'driver' => 'telegram',
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
        'bot_username' => env('TELEGRAM_BOT_USERNAME'),
        'webhook_secret' => env('TELEGRAM_WEBHOOK_SECRET'),
    ],

    'github' => [
        'driver' => 'github',
        'app_id' => env('GITHUB_APP_ID'),
        'private_key' => env('GITHUB_PRIVATE_KEY'),
        'webhook_secret' => env('GITHUB_WEBHOOK_SECRET'),
    ],

    'gitlab' => [
        'driver' => 'gitlab',
        'api_url' => env('GITLAB_API_URL'),
        'token' => env('GITLAB_TOKEN'),
        'repo' => env('GITLAB_REPO'),
        'webhook_secret' => env('GITLAB_WEBHOOK_SECRET'),
        'signing_token' => env('GITLAB_SIGNING_TOKEN'),
    ],

    'teams' => [
        'driver' => 'teams',
        'client_id' => env('TEAMS_CLIENT_ID'),
        'client_secret' => env('TEAMS_CLIENT_SECRET'),
        'tenant_id' => env('TEAMS_TENANT_ID'),
    ],

    'rocketchat' => [
        'driver' => 'rocketchat',
        'server_url' => env('ROCKETCHAT_SERVER_URL'),
        'user_id' => env('ROCKETCHAT_USER_ID'),
        'auth_token' => env('ROCKETCHAT_AUTH_TOKEN'),
        'webhook_token' => env('ROCKETCHAT_WEBHOOK_TOKEN'),
    ],

    'web' => [
        'driver' => 'web',
        // ...
    ],
],
```

```php
'drivers' => [
    'slack' => \Crustum\AiDialog\Driver\Slack\SlackDriver::class,
    'web' => \Crustum\AiDialog\Driver\Web\WebDriver::class,
],
```

Because each connection represents one account, you may define multiple connections using the same driver, such as two Slack connections for separate Slack workspaces. To learn about the `web` connection options, check out running web turns. For socket, poll, RocketChat, and terminal connections, see Platforms. Full key reference lives in `config/ai_dialog.php`.

<a name="webhooks"></a>
### Webhooks

Each bot receives webhooks for its connections at this URL:

```text
{APP_URL}/ai-dialog/webhook/{bot}/{connection}
```

For example, a bot named `support` receives Slack webhooks at `/ai-dialog/webhook/support/slack`. AiDialog acknowledges every webhook immediately, then processes the event on your queue.

A bot accepts webhooks only for connections registered on that bot. AiDialog returns a `404` status code for webhooks sent to any unregistered bot or connection, and for failed `verify()` checks, to hide authentication failures. When the driver implements inline responses (Slack only; Telegram, GitHub, GitLab, and RocketChat webhook drivers have no inline-response path), AiDialog answers the platform challenge directly. Only `POST` requests dispatch queue work; all methods answer `204`, with POST dispatching `HandleInboundCommand` first.

<a name="queues"></a>
### Queues

Dialog jobs run on the `aidialog` queue. Override the connection and name in config:

```ini
AI_DIALOG_DISPATCH=queue
AI_DIALOG_QUEUE_CONNECTION=aidialog
AI_DIALOG_QUEUE_NAME=aidialog
AI_DIALOG_TURN_TIMEOUT=60
```

Configure a matching `QueueManager` connection and run a worker consuming it. Set `AI_DIALOG_DISPATCH=inline` locally to run turns in the current process without a worker. Terminal turns always run inline.

Queued jobs that answer your bots' messages time out after 60 seconds by default (`AiDialog.turns.timeout`). If your agents call several slow tools, raise the limit with `AI_DIALOG_TURN_TIMEOUT`, keeping your queue connection's `retry_after` value higher than the timeout. Web turns enforce the same check and throw otherwise.

<a name="rate-limits"></a>
### Rate Limits

When Slack, Telegram, GitHub, GitLab, or Teams rate-limits an API request, AiDialog waits for the duration the platform asks for before retrying. RocketChat uses its transport default of 5 seconds. For short waits, up to 5 seconds by default, AiDialog pauses the job and retries the request in place. You may adjust that threshold with the optional `rate_limit_wait` key for Slack, Telegram, GitHub, GitLab, and Teams:

```php
'turns' => [
    // ...
    'rate_limit_wait' => 5,
],
```

For longer waits, AiDialog releases the job back onto your queue so it runs again once the wait expires, and it releases rate-limited actions, reactions, and commands back onto the queue too. Each job gets up to 3 attempts by default, which you may change with `max_attempts` in the `turns` array. Once attempts run out, AiDialog drops the turn without sending a failure message. Because the `inline` dispatch mode cannot delay jobs, a rate-limited job on `inline` fails immediately, and AiDialog re-processes its messages when the next message arrives.

A retried handler runs from the beginning, so it resends any messages it sent before hitting the rate limit. For an agent bot, AiDialog caches the finished reply and sends it on the next attempt without prompting the agent again, unless a new message arrived in the meantime.

Outside a turn, such as in your own queued jobs, a rate-limited request throws `RateLimitedException`. Call its `retryAfter` method to get the number of seconds to wait:

```php
use Crustum\AiDialog\Exception\RateLimitedException;

try {
    $thread->send('Your deployment finished.');
} catch (RateLimitedException $e) {
    $this->release($e->retryAfter());
}
```

<a name="database-and-cache"></a>
### Database, Cache, and Storage

AiDialog stores threads and messages on your application's database connection, and uses Cake `Cache` for flags and dedupe markers and Cake `Lock` for thread and concurrency guards. Guards go through the `Lock` store. Set `AI_DIALOG_DB_CONNECTION`, `AI_DIALOG_CACHE_STORE`, and `AI_DIALOG_LOCK_STORE` to choose a different database connection or stores:

```ini
AI_DIALOG_DB_CONNECTION=
AI_DIALOG_CACHE_STORE=aidialog
AI_DIALOG_LOCK_STORE=aidialog
AI_DIALOG_STORAGE_RETENTION=60
```

Both `aidialog` cache and lock stores are File-backed defaults registered by the plugin only when the host did not define them. If you run queue workers across multiple servers, every worker must share the same cache and lock stores. Threads idle for `retention` days may be pruned.

AiDialog stages files users send to the configured filesystem under the configured path. Both the queue worker (which stores each file while handling the message) and the web server (which may later serve it to the browser) must be able to reach the same disk:

```ini
AI_DIALOG_ATTACHMENTS_FILESYSTEM=local
AI_DIALOG_ATTACHMENTS_PATH=ai-dialog/attachments
```

Attachments are limited to 5 files and 10 MB per message by default, with MIME verification. When your queue workers run on separate servers from your web server, store attachments in object storage such as an S3-compatible bucket and keep the filesystem private.

<a name="platforms"></a>
## Platforms

AiDialog ships drivers for Slack, Slack Socket Mode, Telegram, Telegram polling, GitHub, GitLab, Teams, RocketChat webhook, and RocketChat socket. Each platform requires its own credentials and, for webhook drivers, a public HTTPS URL, such as a tunnel from Expose or Ngrok, or your production domain.

Run the `ai-dialog setup` command to connect a platform and write its credentials to your local `.env` file:

```shell
bin/cake ai-dialog setup slack

bin/cake ai-dialog setup telegram --bot=support
```

If the webhook URL points at a deployed environment, copy those variables into your production environment as well. You may re-run `ai-dialog setup` whenever your URL changes, and pass `--bot` to limit setup to bots that use the connection. Pass `--force` to bypass only the production-environment confirmation; interactive prompts for tokens, URLs, and rooms still run. Environment names are derived from the connection name: a connection named `slack` uses `SLACK_BOT_TOKEN`, while a connection named `helpdesk` uses `HELPDESK_BOT_TOKEN`. Values append to `AiDialog.setup.env` or `CONFIG/.env` when the file exists and is writable; otherwise setup prints `VAR="value"` lines to copy, with a separate branch for different hosts.

The command lists only connections whose driver implements `ProvidesSetup`, prompts for a public HTTPS URL only when the driver receives webhooks, and prints a `config/ai_dialog.php` snippet only when values changed.

<a name="slack"></a>
### Slack

The fastest way to connect a Slack bot is `ai-dialog setup`. Make sure you have registered your bot on the `slack` connection first, then run:

```shell
bin/cake ai-dialog setup slack
```

The command creates the Slack App with an app configuration token that you can generate under **Your App Configuration Tokens** at [api.slack.com/apps](https://api.slack.com/apps). AiDialog does not save that token. After you install the app and paste its bot token, the command writes `SLACK_BOT_TOKEN` and `SLACK_WEBHOOK_SECRET` to `.env` and points the app at your webhook URL, which Slack verifies right away.

<a name="configuring-slack-manually"></a>
#### Configuring Slack Manually

If you would rather create the Slack App yourself, make sure your application is reachable at a public HTTPS URL and your bot is registered on the `slack` connection first, because Slack sends a verification request as soon as you create the app.

Open [api.slack.com/apps](https://api.slack.com/apps), click **Create New App**, choose **From a manifest**, and select your workspace. Paste the manifest below, replacing `support` with your bot name in `display_information.name` and `bot_user.display_name` and each URL with your bot webhook URL. The `/support` slash command is only an example: setup never creates slash commands, it only repoints the ones already in your manifest at your webhook URL. Remove the `slash_commands` block if you do not need it:

```json
{
    "display_information": {
        "name": "support"
    },
    "features": {
        "app_home": {
            "home_tab_enabled": false,
            "messages_tab_enabled": true,
            "messages_tab_read_only_enabled": false
        },
        "bot_user": {
            "display_name": "support",
            "always_online": true
        },
        "agent_view": {
            "agent_description": "The support bot."
        },
        "slash_commands": [
            {
                "command": "/support",
                "url": "https://example.com/ai-dialog/webhook/support/slack",
                "description": "Talk to the support bot",
                "should_escape": false
            }
        ]
    },
    "oauth_config": {
        "scopes": {
            "bot": [
                "app_mentions:read",
                "assistant:write",
                "channels:history",
                "channels:read",
                "chat:write",
                "chat:write.public",
                "commands",
                "files:read",
                "files:write",
                "groups:history",
                "groups:read",
                "im:history",
                "im:read",
                "im:write",
                "mpim:history",
                "mpim:read",
                "reactions:read",
                "reactions:write",
                "users:read"
            ]
        }
    },
    "settings": {
        "event_subscriptions": {
            "request_url": "https://example.com/ai-dialog/webhook/support/slack",
            "bot_events": [
                "app_mention",
                "message.channels",
                "message.groups",
                "message.im",
                "message.mpim",
                "reaction_added",
                "reaction_removed"
            ]
        },
        "interactivity": {
            "is_enabled": true,
            "request_url": "https://example.com/ai-dialog/webhook/support/slack"
        },
        "org_deploy_enabled": false,
        "socket_mode_enabled": false,
        "token_rotation_enabled": false,
        "pkce_enabled": false,
        "is_mcp_enabled": false
    }
}
```

Once you create the Slack App, Slack warns that the request URL is not verified yet. That is expected, because AiDialog rejects Slack verification requests until you configure the signing secret.

Install the Slack App in your workspace, then copy the "Bot User OAuth Token" from **Install App** and the "Signing Secret" from **Basic Information** into your environment variables:

```ini
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_WEBHOOK_SECRET=your-signing-secret
```

Redeploy your application, then open the app manifest page, check the secret, and click **Verify**. Slack resends the verification challenge and AiDialog confirms the endpoint.

Next, invite the bot to every channel it should read by sending `/invite @support` in each channel. The bot receives direct messages without an invitation. Reinstall the Slack App in your workspace whenever you change its scopes.

Your bot answers the manifest `/support` slash command only when its handler implements `HandlesCommands`, because agent bots do not answer slash commands on their own. If you do not need slash commands, remove the `slash_commands` block from the manifest.

<a name="slack-socket"></a>
### Slack Socket Mode

The `slack-socket` driver polls Slack over a WebSocket connection and needs no public HTTPS URL. It supports the same sending, reactions, channels, users, and attachment capabilities as the `slack` webhook driver, except inline challenge responses.

Configure it with:

```shell
bin/cake ai-dialog setup slack-socket
```

The command keeps your existing app when you paste its manifest, enables socket mode, removes webhook request URLs, and validates the app-level token (`xapp-`) with an `apps.connections.open` call before writing `SLACK_SOCKET_BOT_TOKEN` and `SLACK_SOCKET_APP_TOKEN` to `.env`. Invite the bot with `/invite @support` and reinstall the app after scope changes, as with the webhook driver.

<a name="telegram"></a>
### Telegram

The fastest way to connect a Telegram bot is `ai-dialog setup`. Make sure you have registered your bot on the `telegram` connection first, then run:

```shell
bin/cake ai-dialog setup telegram
```

The command walks you through creating the bot with [@BotFather](https://t.me/botfather), writes `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and `TELEGRAM_WEBHOOK_SECRET` to `.env`, and registers your webhook URL with Telegram. The webhook secret is 64 characters from letters, numbers, underscore, and hyphen.

<a name="configuring-telegram-manually"></a>
#### Configuring Telegram Manually

If you would rather configure the bot yourself, send `/newbot` to [@BotFather](https://t.me/botfather). Add the bot token, its username without the `@`, and a random webhook secret to `.env`. Telegram allows letters, numbers, underscores, and hyphens in the secret:

```ini
TELEGRAM_BOT_TOKEN=123456789:your-bot-token
TELEGRAM_BOT_USERNAME=support_bot
TELEGRAM_WEBHOOK_SECRET=your-random-secret
```

Next, register the webhook URL and secret with Telegram, substituting your bot token, webhook URL, and secret:

```shell
curl -X POST "https://api.telegram.org/bot<your-bot-token>/setWebhook" \
    -d "url=https://example.com/ai-dialog/webhook/support/telegram" \
    -d "secret_token=<your-webhook-secret>" \
    -d "allowed_updates=[\"message\",\"edited_message\",\"channel_post\",\"edited_channel_post\",\"callback_query\",\"message_reaction\"]"
```

By default, Telegram privacy mode limits a bot to group messages aimed directly at it, such as commands and replies to the bot. To receive every message in a group, send `/setprivacy` to BotFather, choose "Disable", then remove the bot from each group and add it back. Telegram also delivers reaction events only to bots that are group administrators.

On Telegram, each chat is a channel. In a group with topics enabled, each topic is its own thread. Otherwise, the entire chat is a single thread.

<a name="telegram-polling"></a>
### Telegram Polling

The `telegram-poll` driver uses long polling with `getUpdates` and needs no public HTTPS URL. It needs only `bot_token` and `bot_username`:

```shell
bin/cake ai-dialog setup telegram-poll
```

Setup deletes any existing webhook and warns when Telegram still reports a webhook URL. It supports the same sending, reactions, and attachment capabilities as the `telegram` webhook driver.

<a name="github"></a>
### GitHub

On GitHub, a repository is a channel, each issue or pull request is a thread, and each comment is a message. Your bot posts comments as a GitHub App. GitHub uses webhook-only delivery; long-poll mode is unavailable because GitHub exposes no long-poll interface.

The fastest way to connect a GitHub bot is `ai-dialog setup`. Make sure you have registered your bot on the `github` connection first, then run:

```shell
bin/cake ai-dialog setup github
```

The command opens a GitHub page prefilled with the permissions, events, and webhook URL your bot needs. The `gh` CLI is optional and only suggests owners; you may always type the owner manually. Once you confirm on GitHub, the command writes `GITHUB_APP_ID`, `GITHUB_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_ID`, and `GITHUB_CLIENT_SECRET` to `.env` and prints a link to install the app. When asked `Allow installation on any account?`, the answer controls the manifest `public` flag.

<a name="configuring-github-manually"></a>
#### Configuring GitHub Manually

If you would rather create the GitHub App yourself, open **Settings > Developer settings > GitHub Apps** for your user or organization, click **New GitHub App**, and configure these settings:

- **Webhook URL**: Your bot webhook URL, such as `https://example.com/ai-dialog/webhook/support/github`.
- **Webhook secret**: A random string that AiDialog uses to verify each webhook.
- **Repository permissions**: "Read and write" for **Issues** and **Pull requests**, and "Read-only" for **Metadata**.
- **Subscribe to events**: **Issues**, **Issue comment**, **Pull request**, and **Pull request review comment**.
- **Where can this GitHub App be installed?**: "Any account" if the app should serve accounts other than your own.

Once you create the app, copy its "App ID" and click **Generate a private key**. Install the app on the repositories your bot serves, then add the App ID, private key, and webhook secret to `.env`. Wrap the key in double quotes so it can span multiple lines, or pass a `file://` URL pointing to the key file — both forms are supported because the loader resolves `file://` paths through OpenSSL:

```ini
GITHUB_APP_ID=123456
GITHUB_WEBHOOK_SECRET=your-random-secret
GITHUB_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----
MIIEpAIBAAKCAQEA...
-----END RSA PRIVATE KEY-----"

# Or...
GITHUB_PRIVATE_KEY=file:///path/to/your-app.private-key.pem
```

For repositories hosted on GitHub Enterprise Server, add a `base_url` option with your instance API URL to the `github` connection in `config/ai_dialog.php`:

```php
'github' => [
    'driver' => 'github',
    // ...
    'base_url' => 'https://github.example.com/api/v3',
],
```

When `client_id` or `client_secret` are empty, setup prints the account-linking hint with the callback URL to add as the GitHub App callback, so linking keeps working.

<a name="github-platform-differences"></a>
#### GitHub Platform Differences

The body of an issue or pull request is the first message in its thread. Comments on a pull request **Files changed** tab form separate threads, so your bot reply appears under the review comment it answers. Both `@{slug}` and `@{slug}[bot]` count as mentions, where `{slug}` is your GitHub App slug.

GitHub renders comments as GitHub Flavored Markdown. Plain strings are posted as literal text, so Markdown characters are escaped and `@` handles do not notify anyone. To format a comment or mention a user, send a `Markdown` instance. Cards render as Markdown, turning link buttons into links and other controls into bold labels.

Because GitHub does not support interactive buttons, tool approval requests ask the user to reply with a word such as `approve` or `reject`. The reply may mention the bot, as in `@support approve`.

On GitHub, an event user `id` returns the author GitHub login, such as `octocat`.

Your bot may add and remove the eight reactions GitHub supports: `ThumbsUp`, `ThumbsDown`, `Laugh`, `Thinking`, `Heart`, `Party`, `Rocket`, and `Eyes`. GitHub does not deliver reaction events to your bot, and while your bot may edit an issue or pull request body, it cannot delete it.

<a name="github-installation-tokens"></a>
#### GitHub Installation Tokens

Sometimes another GitHub client, such as GitHub MCP server, should act as your bot. Instead of signing a GitHub App token yourself, you may ask the GitHub driver for an installation access token with the `installationToken` method:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\AiDialogManager;
use Crustum\AiDialog\Driver\Github\GithubDriver;

$github = AiDialog::container()->get(AiDialogManager::class)->instance('github');

if ($github instanceof GithubDriver) {
    $token = $github->installationToken('acme/handbook');
}
```

By default, the token can only reach the repository you name, which makes it safe to hand to an agent tools. If the client needs every repository your installation serves, set the `scoped` argument to `false`:

```php
$token = $github->installationToken('acme/handbook', scoped: false);
```

GitHub installation tokens expire after an hour. The shared client caches each token and replaces it before it expires, so you should call `installationToken` each time you need a token instead of storing the value yourself.

<a name="gitlab"></a>
### GitLab

On GitLab, a project is a channel, each issue or merge request is a thread, and each note is a message. Your bot posts notes as the token user: a project or group access token posts as its bot user, while a personal access token posts as you. GitLab uses webhook-only delivery; long-poll mode is unavailable because GitLab exposes no long-poll interface.

The fastest way to connect a GitLab bot is `ai-dialog setup`. Make sure you have registered your bot on the `gitlab` connection first, then run:

```shell
bin/cake ai-dialog setup gitlab
```

The command asks for the API URL and a token with the `api` scope, verifies them with `GET /user`, and optionally takes a default project (`group/project` or numeric id; leave empty for group-level, where the project comes from each webhook payload). It then shows your webhook URL, asks which webhook token you use, and writes `GITLAB_API_URL`, `GITLAB_TOKEN`, `GITLAB_REPO` (only when set), and `GITLAB_WEBHOOK_SECRET` or `GITLAB_SIGNING_TOKEN` to `.env`. Variable names derive from the connection name, so a connection named `reviews` writes `REVIEWS_*` instead.

<a name="configuring-gitlab-manually"></a>
#### Configuring GitLab Manually

If you would rather configure the bot yourself, create a token under **User Settings > Access tokens**, or **Settings > Access tokens** of your project or group, with the `api` scope, and copy its value. Project and group tokens create a bot user; personal tokens act as you. Then open **Settings > Webhooks** of your project or group, click **Add new webhook**, and configure these settings:

- **URL**: Your bot webhook URL, such as `https://example.com/ai-dialog/webhook/support/gitlab`.
- **Secret token**: A random string AiDialog verifies against `X-Gitlab-Token`. Alternatively, generate a **signing token** in GitLab and store it as the signing key instead.
- **Trigger**: **Comments**, **Merge request events**, and **Emoji events**.

Add the API URL, token, default project, and webhook secret to `.env`:

```ini
GITLAB_API_URL=https://gitlab.com/api/v4
GITLAB_TOKEN=glpat-xxxxxxxxxxxxxxxxxxxx
GITLAB_REPO=acme/handbook
GITLAB_WEBHOOK_SECRET=your-random-secret

# Or, when GitLab generated a signing token for the hook:
GITLAB_SIGNING_TOKEN=whsec_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

For self-managed instances, point `api_url` at your host, such as `https://gitlab.example.com/api/v4`. Plain HTTP hosts work too, such as `http://localhost:8989/api/v4`.

<a name="gitlab-platform-differences"></a>
#### GitLab Platform Differences

Every note belongs to a discussion, including top-level comments, so each incoming comment maps to its discussion thread. The bot replies inside that discussion. Replying to a top-level comment turns it into a thread in the GitLab UI, and the reply lands in the same thread the bot was mentioned in.

Mentions count when `@username` appears outside code spans, fenced code blocks, and block quotes. AiDialog strips its own mention from the message text and keeps mentions of other people as `@Name`.

GitLab renders notes as GitLab Flavored Markdown, keeping references such as `~label`, `!12`, and `#42` linkable. Plain strings are posted as written, so Markdown characters are not escaped and `@` handles notify as usual. To format a note or mention a user, send a `Markdown` instance. Cards render as Markdown, turning link buttons into links and other controls into bold labels. Notes accept up to 1 MiB; a verbatim body goes under the raw payload `gitlab` `body` key.

Because GitLab does not support interactive buttons, tool approval requests ask the user to reply with a word such as `approve` or `reject`. The reply may mention the bot, as in `@bot approve`.

On GitLab, an event user `id` returns the numeric user id, and `username` returns the login, such as `octocat`. AiDialog resolves the bot identity with `GET /user` and ignores its own notes, so the bot never answers itself.

Your bot may add award emoji to notes (`thumbsup`, `thumbsdown`, and friends) and remove the ones it left itself. GitLab delivers emoji events to your bot, and while your bot may edit a note, webhook deliveries never report deleted notes.

Account linking is not supported on GitLab.

<a name="teams"></a>
### Teams

On Microsoft Teams, a personal chat with your bot is a direct message, and a group chat is a channel with a single thread. In a Teams channel, each post and its replies form a thread, so your bot answers in the reply chain where it was mentioned.

The fastest way to connect a Teams bot is `ai-dialog setup`. Make sure you have registered your bot on the `teams` connection first, then run:

```shell
bin/cake ai-dialog setup teams
```

You need a Microsoft 365 account that may upload custom Teams apps. The command cannot set the bot messaging endpoint for you, so it shows your webhook URL and walks you through creating the bot in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots). Once you paste the bot ID, client secret, and tenant ID, the command checks them with Microsoft Entra and writes `TEAMS_CLIENT_ID`, `TEAMS_CLIENT_SECRET`, and `TEAMS_TENANT_ID` to `.env`. Connection keys are `client_id`, `client_secret`, and `tenant_id`. Verification checks the bearer JWT against the Bot Framework OpenID keys.

<a name="configuring-teams-manually"></a>
#### Configuring Teams Manually

If you would rather configure the bot yourself, open **Tools > Bot management** in the [Teams Developer Portal](https://dev.teams.microsoft.com/bots) and create a new bot. Under **Configure**, choose **HTTPS endpoint** and enter your bot webhook URL, such as `https://example.com/ai-dialog/webhook/support/teams`. Under **Client secrets**, add a secret and copy its value. Then add the bot ID, the secret, and your Microsoft Entra tenant ID to `.env`:

```ini
TEAMS_CLIENT_ID=00000000-0000-0000-0000-000000000000
TEAMS_CLIENT_SECRET=your-client-secret
TEAMS_TENANT_ID=00000000-0000-0000-0000-000000000000
```

To message the bot, add it to a Teams app under **Apps > App features > Bot** in the Developer Portal and choose **Preview in Teams**.

> [!WARNING]
> When `TEAMS_TENANT_ID` is empty, the bot is multi-tenant and accepts messages from any Microsoft 365 organization that installs it. Set the tenant ID to limit the bot to your own organization.

<a name="teams-platform-differences"></a>
#### Teams Platform Differences

By default, Teams sends your bot only the channel and group chat messages that mention it. AiDialog removes the bot own mention from the message text, and turns mentions of other people into `@Name`.

On Teams, an event user `id` returns the person Microsoft Entra object ID, or their Teams user ID when Teams does not send one. AiDialog posts plain strings as plain text. To format a message or mention a user, send a `Markdown` instance:

```php
use Crustum\AiInteraction\Markdown;

$thread->send(Markdown::new('**Done**. See the [release notes](https://example.com).'));
$thread->send(Markdown::new('Reviewed by ' . $thread->mention($message->user())));
```

AiDialog renders cards as Adaptive Cards, so buttons, menus, and tool approvals work as they do on Slack. Teams bots cannot add reactions or send ephemeral messages, and AiDialog does not download files users send on Teams. To check which other features Teams supports, check out the capabilities table.

<a name="rocketchat"></a>
### RocketChat

The `rocketchat` driver receives RocketChat outgoing webhooks and sends through the REST API. It supports text, edits, deletions, and message history. Reactions, attachments, user lookup, channel lookup, direct-message opening, and status updates are not supported.

Configure it with:

```shell
bin/cake ai-dialog setup rocketchat
```

The command verifies credentials with a `me` call and requires a non-empty webhook token. Connection keys are `server_url`, `user_id`, `auth_token`, and `webhook_token`. Verification compares the webhook body token.

Card actions render as numbered reply lists in text and UIKit sections. Interactive button callbacks and ephemeral messages remain unsupported.

<a name="rocketchat-socket"></a>
### RocketChat Socket

The `rocketchat-socket` driver watches rooms over a DDP socket and needs no public HTTPS URL. Connection keys are `server_url`, `user_id`, `auth_token`, and `room`:

```shell
bin/cake ai-dialog setup rocketchat-socket
```

The command verifies credentials with a `me` call and verifies each room with `roomInfo` during setup. `room` accepts a single room ID, a comma-separated list, `all`, or `*`. With `all`, the driver auto-discovers joined rooms plus direct messages and child discussions. Setup skips rooms that cannot be confirmed with a warning; the handshake fails only when none confirm. At runtime the socket merges `listRooms`, `listDirectRooms`, and discussions and throws only when the final list is empty.

On RocketChat, a top-level `/cmd` never reaches the bot because the client eats the slash. Use `@bot cmd` or a bare `help`, `clear`, `stop`, or `start` with a mention instead.

<a name="defining-bots"></a>
## Defining Bots

You register bots with `BotRegistrar`. Inject it in your application bootstrap or fetch it from the `AiDialog` container accessor:

```php
use App\Ai\Agents\Assistant;
use Crustum\AiDialog\BotRegistrar;

$registrar->agent('assistant', Assistant::class)
    ->connections([
        'web',
        // 'slack',
        // 'telegram',
    ]);
```

Every bot has a name, one or more connections, and either an AI agent or a handler that answers incoming messages:

- An **agent bot** answers messages with an AI agent and is registered with `BotRegistrar::agent`. Choose an agent bot for open-ended conversations, such as answering support questions.
- A **handler bot** answers messages with a PHP handler class you write and is registered with `BotRegistrar::bot`. Choose a handler bot for predictable commands and workflows, such as running a deployment when someone types `/deploy`.

An agent bot can also pair with a handler for specific events such as slash commands.

Generate an agent with `bin/cake bake bot SupportAgent --agent`, or a handler with `bin/cake bake bot DeployBot`. Register them with `connection` for one connection, or `connections` for an array:

```php
use App\Ai\Agents\SupportAgent;
use App\Bot\DeployBot;

$registrar->agent('support', SupportAgent::class)
    ->connection('slack', 'telegram');

$registrar->bot('deploy', DeployBot::class)
    ->connection('slack');
```

Each time a bot answers new messages in a thread is called a "turn". AiDialog runs at most one turn per thread at a time.

To inspect every registered bot and its connections, run the `ai-dialog bots` command:

```shell
bin/cake ai-dialog bots
```

<a name="chatting-from-the-terminal"></a>
### Chatting From the Terminal

While building a bot, you can chat with it locally in your terminal with `ai-dialog chat`. The chat always runs the rich terminal UI, so it needs an interactive terminal:

```shell
bin/cake ai-dialog chat support
```

Chat flags: `--connection` (default `terminal`), `--thread`, `--user`. A leading `//` escapes a slash: `//deploy` sends literal `/deploy` instead of running a command.

To chat as one of your application users, pass the user id to `--user`. AiDialog resolves the terminal user through the closure registered with `resolveUsersUsing`. Each bot event `user` method returns that user, and an agent bot receives them as its `$participant`, as on the `web` connection:

```shell
bin/cake ai-dialog chat support --user=1
```

Terminal chat runs synchronously inline in your shell, so it does not need a chat platform, a deployment, or a queue worker. For agent bots, it also prints each tool call the agent makes.

Every line you type arrives as a direct message. If a handler implements `HandlesMentions` without implementing `HandlesDirectMessages` or `HandlesMessages`, AiDialog delivers terminal messages to `handleMention`, so the handler generated by `bake bot` answers them out of the box.

Lines starting with `/` arrive as slash commands, except for built-in terminal commands, which you can list by typing `/help`. Type `/exit` to leave the chat. Type `/id` to see the id to resume the conversation later with `--thread`. When resuming a user conversation, pass the same `--user` id you started with.

You may omit the bot name when your application defines only one bot.

The terminal chat offers built-in commands `/new`, `/id`, `/clear`, `/tools`, `/reasoning`, and `/help`, all inside the rich terminal UI.

<a name="debouncing-messages"></a>
### Debouncing Messages

People often send several short messages in a row instead of one paragraph. Call `debounce` to wait a few seconds after a message arrives before starting a turn, so AiDialog groups follow-up messages into the same turn:

```php
$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->debounce(3);
```

To apply a default debounce delay to every bot, set `AI_DIALOG_TURN_DEBOUNCE` in `.env`.

<a name="middleware"></a>
### Middleware

Middleware let you inspect, transform, or drop incoming bot events before your bot handles them. Generate a middleware class in `src/Bot/Middleware` with `bake bot_middleware`:

```shell
bin/cake bake bot_middleware EnsureUserIsEmployee
```

Call `$next($event)` to pass the event to your bot, or return `null` to drop it:

```php
<?php
declare(strict_types=1);

namespace App\Bot\Middleware;

use Closure;
use Crustum\AiDialog\Contract\BotEvent;
use Crustum\AiDialog\Routing\BotMiddleware;

class EnsureUserIsEmployee implements BotMiddleware
{
    /**
     * @param array<int, string> $employees Allowed user ids
     */
    public function __construct(protected array $employees = ['U1'])
    {
    }

    /**
     * Handle an incoming bot event.
     */
    public function handle(BotEvent $event, Closure $next): mixed
    {
        if (!in_array($event->user()->id(), $this->employees, true)) {
            return null;
        }

        return $next($event);
    }
}
```

Attach middleware to a bot with `middleware`, which accepts class names, closures, and middleware instances:

```php
$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->middleware(EnsureUserIsEmployee::class);
```

For example, to restrict a bot to direct messages, pass a closure that drops every other event:

```php
$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->middleware(function (BotEvent $event, Closure $next) {
        return $event->isDirectMessage() ? $next($event) : null;
    });
```

Middleware runs once per batched message for the whole dispatch, with surviving messages attached to the driving message. A message your middleware drops is left out of the turn, and the newest passing non-scheduled message drives it.

When AiDialog batches messages that arrive mid-turn into the next turn, your middleware runs once per message in the batch. Check `$message->isScheduled()` if you want to let scheduled turns through, since the generic event carries no scheduled flag.

<a name="ai-agents"></a>
## AI Agents

Any agent built with `crustum/cakephp-ai` can answer a bot messages. AiDialog installs the AI plugin as a dependency, and the manifest publishes the migrations agents need to store conversation history.

<a name="agent-bots"></a>
### Agent Bots

An agent that answers a bot messages should use the `RemembersConversationsTrait` so it keeps earlier messages from each thread in its conversation history. Running `bake bot` with `--agent` generates an agent with that trait already applied:

```shell
bin/cake bake bot SupportAgent --agent
```

Once registered with `BotRegistrar::agent`, the agent answers mentions, direct messages, and messages in subscribed threads, and AiDialog shows a typing indicator while it works. Unlike a handler bot, an agent bot does not wait for an in-progress turn to finish: if a new message arrives mid-turn, AiDialog stops the current turn and starts a new one with every waiting message. Stopping a turn will not undo work that a tool has already executed.

On Slack, Telegram, and `ai-dialog chat`, agent bots do not answer slash commands. To handle slash commands, pair the agent with a handler that implements `HandlesCommands`. On the `web` connection, a message starting with `/` is treated as a slash command only when the bot handler implements `HandlesCommands`. Otherwise, it reaches the agent as a regular message.

By default, an agent bot subscribes to every thread where someone mentions it, so follow-up replies do not need another mention. Call `unsubscribeFromMentions` to require a mention on every message:

```php
$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->unsubscribeFromMentions();
```

If you need to choose which agent handles a turn at runtime, pass a closure to `BotRegistrar::agent`. AiDialog passes the current `Thread` to the closure, with named-argument injection for `thread`, `message`, `participant`, `bot`, `event`, and `command`:

```php
use Crustum\AiDialog\Thread;

$registrar->agent('support', fn (Thread $thread) => $thread->isDirectMessage()
    ? new ConciergeAgent
    : new SupportAgent
)->connection('slack');
```

Your closure may also declare a `$message` parameter to receive the newest `BotEvent`, such as to pass the sender to your agent. On scheduled and prompted turns, that user is anonymous:

```php
use Crustum\AiDialog\BotEvent\Message;

$registrar->agent('support', fn (Message $message) => new SupportAgent($message->user()))
    ->connection('slack');
```

On the `web` connection, or when chatting from the terminal with `--user`, your closure may also declare a `$participant` parameter to receive the chat owner. Typically, this is your application authenticated user, so you can pass them to your agent and its tools to scope queries to their own records:

```php
use App\Model\Entity\User;

$registrar->agent('assistant', fn (?User $participant) => new Assistant($participant))
    ->connection('web');
```

> [!WARNING]
> Web turns run on your queue, where no user is authenticated, so `auth()->user()` returns `null` inside your agent and its tools. Pass `$participant` to your agent instead. `$participant` is `null` for guests and on other connections unless you chat from the terminal with `--user`.

<a name="agent-tools"></a>
### Agent Tools

AiDialog gives every agent bot built-in tools for interacting with the current thread. With these tools, an agent can read thread history, look up users and channels, download attachments, add and remove reactions, and manage thread subscriptions. The tools are grouped by capability:

| Group | Tools | Enabled by Default |
| --- | --- | --- |
| `threadContext` | `ListMessages`, `ListUsers`, `GetUser`, `GetChannel`, `DownloadAttachment` | Yes |
| `reactions` | `AddReaction`, `RemoveReaction` | Yes |
| `subscriptions` | `Subscribe`, `Unsubscribe` | Yes |
| `messaging` | `SendMessage`, `EditMessage`, `DeleteMessage`, `UpdateStatus` | No |
| `cards` | `SendCard`, `EditCard` | No |

AiDialog registers only the tools supported in the current thread. For example, reaction tools are registered only when the platform supports reactions, and `ListUsers`, `GetChannel`, `Subscribe`, and `Unsubscribe` are not registered in direct messages. Because a web chat has a single user and no channel, agents on the `web` connection receive none of the default tools.

To disable specific default tools for an agent bot, call `withoutTools`. Each excluded entry must be an agent tool class, otherwise registration throws:

```php
use Crustum\AiDialog\Ai\Tool\Subscribe;

$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->withoutTools([Subscribe::class]);
```

The `messaging` and `cards` groups are disabled by default. To enable them, return them from your agent `tools` method using the registrar toolset:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    $toolset = AiDialog::container()->get(BotRegistrar::class)->tools();

    return [
        ...$toolset->messaging(),
        ...$toolset->cards(),
    ];
}
```

The `cards` tools let an agent send interactive cards with buttons. Clicking one of those buttons starts a new turn for the agent. To handle button clicks with your own PHP code instead, pair the agent with a handler that implements `HandlesActions`. AiDialog still handles tool approval buttons automatically.

On Slack, you may also return `SendEphemeralMessage` from your agent `tools` method to send a reply visible only to the user who started the turn. Unlike the grouped tools, `SendEphemeralMessage` requires approval by default. Call `withoutApproval` if the agent should send ephemeral messages without asking:

```php
use Crustum\AiDialog\Ai\Tool\Slack\SendEphemeralMessage;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    return [
        (new SendEphemeralMessage)->withoutApproval(),
    ];
}
```

Your own AI tools run alongside AiDialog tools. To register a custom tool conditionally based on the thread, add a `shouldRegister` method to the tool. AiDialog passes the current `Thread`, and resolves any extra type-hinted container dependencies, defaults, or nullables through the container, and registers the tool only when the method returns `true`:

```php
use Crustum\AiDialog\Enum\Capability;
use Crustum\AiDialog\Thread;

/**
 * Determine if the tool should be registered for the given thread.
 */
public function shouldRegister(Thread $thread): bool
{
    return $thread->supports(Capability::EditMessage);
}
```

#### Using the Current Thread in Tools

Your custom tools can also act on the current thread, such as sending a card. Resolve `Crustum\AiDialog\ThreadContext` from the container and call its `thread` method, which throws when you prompt the agent directly outside a bot:

```php
use App\Model\Entity\Order;
use Crustum\Ai\Tools\Request;
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Card\Text;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\ThreadContext;
use Stringable;

/**
 * Execute the tool.
 */
public function handle(Request $request): Stringable|string
{
    $thread = AiDialog::container()->get(ThreadContext::class)->thread();

    $order = $this->Orders->get($request['order_id']);

    $thread->send(
        Card::new("Order #{$order->id}")
            ->withChildren(Text::new("**Total:** {$order->total}"))
            ->withFallback("Order #{$order->id}"),
    );

    return 'The order card was sent.';
}
```

<a name="tool-approvals"></a>
### Tool Approvals

Whenever an agent bot calls a tool that requires approval, AiDialog pauses the turn and sends a card with **Approve** and **Reject** buttons. Once the user responds, AiDialog resumes the turn. Your own tools that require approval work automatically with no extra configuration.

> [!NOTE]
> Tool approvals require an agent that uses the `RemembersConversationsTrait`.

Built-in tool groups do not require approval by default. To require approval for specific tools, pass their class names to `requireApproval` on the tool group:

```php
use Crustum\AiDialog\Ai\Tool\SendMessage;

/**
 * Get the tools available to the agent.
 *
 * @return Tool[]
 */
public function tools(): iterable
{
    $toolset = AiDialog::container()->get(BotRegistrar::class)->tools();

    return [
        ...$toolset->messaging()->requireApproval(SendMessage::class),
    ];
}
```

Calling `requireApproval` with no arguments requires approval for every tool in that group that supports it. The `threadContext` tools and `UpdateStatus` never require approval.

Only the user whose message started the turn can answer the approval request. On scheduled and prompted turns, where no user started the turn, anyone in the thread can answer.

Users can answer by clicking a button or replying with a single approval word such as `yes` or `approve` to confirm and `no` or `reject` to deny. Full sets accept `yes,y,yep,yeah,ok,okay,approve,approved,confirm,go` and `no,n,nope,stop,cancel,deny,denied,reject,rejected`, with leading mentions stripped and punctuation trimmed. On platforms without buttons, such as GitHub and GitLab, replying with text is the only option.

The approval card shows all of the tool arguments in full. If the arguments are too large for the platform to display, AiDialog refuses to run the tool and notifies the user in the thread that the request was too large to review.

On chat platforms, pending approvals expire after one hour by default. To change that duration, add the optional `approval_ttl` in seconds to the `turns` array in `config/ai_dialog.php`:

```php
'turns' => [
    // ...
    'approval_ttl' => 7200,
],
```

AiDialog dispatches `AiDialog.approvalRequested` and `AiDialog.approvalResolved` events on chat platforms as approvals are requested and decided. Register listeners in `Application::bootstrap()` or `AppServiceProvider` to audit or log each decision:

```php
use Cake\Event\EventInterface;
use Cake\Event\EventManager;
use Cake\Log\Log;
use Crustum\AiDialog\Event\ApprovalResolved;

EventManager::instance()->on(function (EventInterface $event) {
    if ($event instanceof ApprovalResolved) {
        Log::info('Tool approval resolved.', ['approved' => $event->isApproved()]);
    }
});
```

On the `web` connection, the browser renders and submits approval requests instead.

<a name="scheduled-turns"></a>
### Scheduled Turns

An agent bot can run on a schedule through the `crustum/cakephp-scheduling` task scheduler. Call `schedule` with a prompt and an optional schedule name, call `in` to choose a destination, and chain any scheduler frequency methods. A schedule without `in()` fails validation at registration and run time, so always set at least one destination:

```php
$registrar->agent('support', SupportAgent::class)
    ->connection('slack')
    ->schedule('Summarize yesterday and flag anything unusual.', 'daily-summary')
    ->in('slack', '#general')
    ->weekdays()
    ->dailyAt('09:00');
```

The optional second argument names the schedule so you can trigger it with `ai-dialog schedule run`. Because the name defaults to the bot name, give each schedule a unique name when a bot defines more than one.

The `in` method accepts a channel ID or name such as `#general`, and on Slack it also accepts a username such as `@oncall` to send a direct message. You may chain `in` multiple times to target several destinations, after calling `connection`.

If the agent decides there is nothing to report, such as when asked to post failed deployments and none failed, AiDialog sends no message. When the agent does post, users can reply in that thread without mentioning the bot.

Schedules use your application timezone by default. Set `AI_DIALOG_SCHEDULES_TIMEZONE` in `.env` to change the default for every schedule, or chain `timezone` onto a single schedule:

```php
->weekdays()
->dailyAt('09:00')
->timezone('Europe/Lisbon');
```

To disable all scheduled turns, such as on your local machine, set `AI_DIALOG_SCHEDULES_ENABLED=false` in `.env`.

List every registered schedule with `ai-dialog schedule list`, or dispatch one immediately to your queue with `ai-dialog schedule run`:

```shell
bin/cake ai-dialog schedule list

bin/cake ai-dialog schedule run support daily-summary
```

> [!NOTE]
> Scheduled turns require both a running scheduler and a queue worker.

<a name="prompting-agents"></a>
### Prompting Agents

When an event in your application should trigger an agent turn, such as a failed deployment inside an event listener or queued job, call `prompt` on a thread retrieved from the agent bot. Like scheduled turns, the prompted turn runs on your queue:

```php
$registrar->get('support')
    ->thread('slack', '#deployments')
    ->prompt("Deployment {$deployment->id} failed. Find out why and tell the team.");
```

Pass a `key` argument to make the prompt idempotent. AiDialog ignores any subsequent prompt with the same key in the same thread, preventing a retried job from triggering duplicate turns:

```php
->prompt('Summarize the incident.', key: "incident-{$incident->id}");
```

Unlike an incoming user message, a prompted turn waits for any active turn in the thread to finish instead of interrupting it. As with scheduled turns, AiDialog posts nothing if the agent decides there is nothing to report.

<a name="handlers"></a>
## Handlers

Handler bots answer messages with your own PHP code instead of an AI agent. For example, a handler bot might trigger a deployment when someone runs `/deploy`, or post an interactive card when an order needs review.

<a name="creating-handlers"></a>
### Creating Handlers

Generate a new handler in `src/Bot` using the `bake bot` command:

```shell
bin/cake bake bot DeployBot
```

AiDialog resolves handlers through the container, so you can type-hint any dependencies in the constructor. `BotRegistrar::bot()` accepts variadic handler classes and registers each into routing slots. Only a duplicate handler for the same slot throws; what throws unconditionally is a second `->handler()` call. Implement the contract for each type of event your handler should receive:

```php
<?php
declare(strict_types=1);

namespace App\Bot;

use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\Contract\HandlesMentions;

class DeployBot implements HandlesMentions
{
    /**
     * Handle a message that mentions the bot.
     */
    public function handleMention(Message $message): void
    {
        $message->thread()->send('Hello, '.($message->user()->name() ?? 'there').'!');
    }
}
```

AiDialog resolves a handler with the container, injecting the registered `Bot` instance when the constructor declares it. Only one handler per bot is supported; registering a second handler throws.

Routing is two-tier. For `Message` events AiDialog checks, in order: scheduled turns are ignored, then the direct-message slot, then subscribed threads, then mentions, then generic messages, then direct messages treated as mentions. For other events AiDialog dispatches by event class. AiDialog calls only the first matching handler, even if a message matches multiple contracts, and always ignores events triggered by your bot itself.

The handler generated by `bake bot` implements only `HandlesMentions`. In terminal chat and web chat, where every message is a direct message, AiDialog routes those messages to `handleMention` only as a last resort after direct-message, subscribed, mention, and generic slots miss, and only when the driver treats direct messages as mentions. A handler implementing `HandlesMessages`, `HandlesDirectMessages`, or `HandlesSubscribedMessages` receives terminal and web direct messages there instead.

Available handler contracts in `Crustum\AiDialog\Contract`, in the order AiDialog checks them for messages:

| Contract | Method | Receives |
| --- | --- | --- |
| `HandlesDirectMessages` | `handleDirectMessage` | Messages sent directly to the bot. |
| `HandlesSubscribedMessages` | `handleSubscribedMessage` | Messages in subscribed threads. |
| `HandlesMentions` | `handleMention` | Messages that mention the bot. |
| `HandlesMessages` | `handleMessage` | Any other message. |
| `HandlesMessageUpdates` | `handleMessageUpdate` | Edited messages. |
| `HandlesMessageDeletions` | `handleMessageDeletion` | Deleted messages. |
| `HandlesCommands` | `handleCommand` | Slash commands. |
| `HandlesActions` | `handleAction` | Button clicks and menu selections. |
| `HandlesReactions` | `handleReaction` | Emoji reactions. |
| `HandlesFallback` | `handleFallback` | Any event that no other method handles. |

<a name="bot-events"></a>
### Bot Events

Each handler method receives an event from `Crustum\AiDialog\BotEvent`, such as the `Message` event passed to `handleMention`. Every event provides a `thread` method returning the event `Thread`:

| Event | Methods |
| --- | --- |
| `Message` | `id`, `text`, `user`, `sentAt`, `isMention`, `isDirectMessage`, `isEdited`, `isScheduled`, `attachments`, `batch`, `others`, `addReaction`, `removeReaction` |
| `Command` | `name`, `text`, `user` |
| `Action` | `actionId`, `value`, `messageId`, `user` |
| `Reaction` | `emoji`, `is`, `isAdded`, `messageId`, `user` |
| `MessageUpdated` | `message` |
| `MessageDeleted` | `messageId`, `deletedAt` |

An event `user` method returns a `Crustum\AiDialog\User` instance with `id`, `name`, `username`, `isBot`, `isSelf`, and `isAnonymous` methods. `name` and `username` return `null` when the platform does not supply them, and `isAnonymous` returns `true` for guests and scheduled turns. Self-messages are ignored. User ids are strings; anonymous users have an empty id.

On a `Command` event, `name` returns the command name without its leading slash:

```php
use App\Job\DeployApplication;
use Crustum\AiDialog\BotEvent\Command;

/**
 * Handle a slash command.
 */
public function handleCommand(Command $command): void
{
    match ($command->name()) {
        'deploy' => DeployApplication::dispatch($command->thread()),
        default => $command->thread()->send("Unknown command [/{$command->name()}]."),
    };
}
```

Because each platform names emoji differently, compare reactions against cases of the `Emoji` enum using `is`:

```php
use Crustum\AiDialog\BotEvent\Reaction;
use Crustum\AiDialog\Enum\Emoji;

/**
 * Handle an emoji reaction.
 */
public function handleReaction(Reaction $reaction): void
{
    if ($reaction->is(Emoji::ThumbsUp) && $reaction->isAdded()) {
        // ...
    }
}
```

<a name="linking-platform-accounts"></a>
### Linking Platform Accounts

Every platform assigns its own user id, such as `U0123456789` on Slack, so the same person has a different id on each platform. AiDialog can link each platform account to one of your application users. The manifest copies the plugin migrations that store the links. Run them:

```shell
bin/cake manifest install --plugin Crustum/AiDialog

bin/cake migrations migrate
```

The `account_type` column stores the application entity class directly. Migrations run as a single plugin set with entity class names, matching the Converse account column intent via Cake conventions.

Once a platform account is linked, the `account` method of a bot event returns the application user who owns it, or `null` if nobody has linked the account yet. Pass an `AccountLinker` resolved from the container:

```php
use Crustum\AiDialog\Account\AccountLinker;
use Crustum\AiDialog\AiDialog;

public function handleMessage(Message $message): void
{
    $linker = AiDialog::container()->get(AccountLinker::class);
    $user = $message->account($linker);

    // ...
}
```

Because an agent bot closure can accept both the web chat `$participant` and the incoming `$message`, one bot definition can resolve the application user across every connection:

```php
use App\Ai\Agents\SupportAgent;
use App\Model\Entity\User;
use Crustum\AiDialog\Account\AccountLinker;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotEvent\Message;

$registrar->agent('support', fn (?User $participant, Message $message) => new SupportAgent(
    $participant ?? $message->account(AiDialog::container()->get(AccountLinker::class)),
))->connection('web', 'slack', 'telegram');
```

#### Requiring Linked Accounts

To answer only people who have linked their account, add the `RequireLinkedAccount` middleware to your bot:

```php
use Crustum\AiDialog\Account\RequireLinkedAccount;

$registrar->agent('support', SupportAgent::class)
    ->connection('slack', 'telegram', 'github')
    ->middleware(RequireLinkedAccount::class);
```

The middleware drops events from people without a linked account and sends them a link instead. Anyone who opens the link becomes the owner of the platform account, so the middleware only sends it where the sender alone can see it: in the direct message the user wrote from, as an ephemeral message on Slack, or by direct message on Telegram. When the bot cannot message a Telegram user first, it asks them to send it a direct message. Until the user links, the bot keeps offering the same link. Events from other bots and from Telegram channels cannot be linked, so the middleware drops them without sending a link. The middleware does not apply to web chat or the terminal, where the connection `middleware` and guest settings decide who may chat, and the `account` method returns `null` there.

The link opens a confirmation page in your application, behind your authentication middleware. AiDialog does not ship this page, so tell AiDialog how to render it with `linkAccountView`. The closure receives a `PendingLink` and the Cake `ServerRequest`:

```php
use Cake\Http\ServerRequest;
use Crustum\AiDialog\Account\PendingLink;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

AiDialog::container()->get(BotRegistrar::class)->linkAccountView(
    fn (PendingLink $link, ServerRequest $request) => $this->renderLinkPage($link),
);
```

The closure receives a `PendingLink` that describes the platform account:

```php
$link->platform();
$link->user()->username() ?? $link->user()->id();
$link->url();
$link->expiresAt();
$link->isEphemeral();
```

The page should ask the signed-in user to confirm, and submit a `POST` request to the link `url`. Someone may send a user their own link and ask them to open it, and confirming would let that person chat account act as the user. So the page should name the platform and the account handle, and tell the user to continue only if they asked the bot for the link. Display names may be faked, so show the handle rather than the name:

```php
// In src/Controller/AccountsController.php
echo $this->Form->create(null, ['url' => $link->url()]);
echo '<p>Connect the ' . h($link->platform()) . ' account <strong>' . h($link->user()->username() ?? $link->user()->id()) . '</strong> to your account?</p>';
echo '<p>Only continue if you asked the bot for this link yourself.</p>';
echo $this->Form->submit('Connect');
echo $this->Form->end();
```

Once the user confirms, AiDialog links the account, dispatches the `Crustum\AiDialog\Event\AccountLinked` event, and redirects the browser to `/`. The landing page consumes `aidialog.linked` from the session once via `Session::consume()`. The bot then tells the user the account is connected and answers the message the user sent before linking, so they do not need to send it again. You may change the redirect path, the middleware that guards these routes, and how many seconds a link stays valid in the `accounts` section of `config/ai_dialog.php`.

On GitHub, every comment is public, so the bot instead posts a link that signs the user in with GitHub. Signing in proves who owns the GitHub account, so a stranger who opens the link can only link their own account. To support this, add the GitHub App client ID and client secret to `.env`, and add `https://example.com/ai-dialog/accounts/github/callback` as the app callback URL. The `ai-dialog setup` command does both for you when it creates the app:

```ini
GITHUB_CLIENT_ID=Iv1.0123456789abcdef
GITHUB_CLIENT_SECRET=your-client-secret
```

GitHub logins may change, and a new user may later take a login that someone else gave up. For this reason, AiDialog links each GitHub account by its numeric ID, which it reads from each comment webhook, so a link never follows a login to a new owner.

##### Linking Accounts From Your Application

Users may also start linking from your application, such as from a settings page. The `linkCode` method creates a short-lived code for the given account and connection:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

$code = AiDialog::container()->get(BotRegistrar::class)->linkCode($account, 'telegram');

$code->code();
$code->url();
```

When a user sends the code to your bot in a direct message, AiDialog links their platform account to your user and replies that the account is connected. Anyone who sends the code first gets linked, so you should show it only to the signed-in user. Each code works once with a `link-` prefix and claim lock, and a code posted in a visible channel stops working right away across all configured connections. A code never moves a platform account that is already linked to a different user, so that user must unlink it first. On Telegram, the `url` method returns a link that opens a chat with your bot and sends the code for the user. On GitHub, it returns the URL that signs the user in with GitHub. On Slack, `url` returns `null`, so you should show the code and ask the user to send it to your bot in a direct message.

To link, look up, or unlink an account yourself, use the `linkAccount`, `linkedAccount`, and `unlinkAccount` methods. Every link is stored as a `Crustum\AiDialog\Model\Entity\LinkedAccount`, so you may add an association to your `UsersTable` to list or remove a user links:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

$registrar = AiDialog::container()->get(BotRegistrar::class);

$registrar->linkAccount('slack', 'U0123456789', $user);

$registrar->linkedAccount('slack', 'U0123456789');

$registrar->unlinkAccount('slack', 'U0123456789');
```

<a name="subscriptions"></a>
### Subscriptions

Call `subscribe` on a thread when your handler should receive every follow-up message in that thread without needing another mention. AiDialog routes subsequent messages in subscribed threads to `handleSubscribedMessage`:

```php
use Crustum\AiDialog\BotEvent\Message;

/**
 * Handle a message that mentions the bot.
 */
public function handleMention(Message $message): void
{
    $message->thread()->subscribe();
}
```

Call `unsubscribe` to stop listening to the thread, or `isSubscribed` to check whether the bot is currently subscribed. Users can subscribe a thread so the bot answers follow-up messages without a new mention. Agent bots subscribe automatically on mention when no paired handler claims the message and the agent is about to run, unless `unsubscribeFromMentions` was called. Handler bots answer subscribed threads through `HandlesSubscribedMessages`. Manage subscriptions from the thread:

```php
$thread->subscribe();
$thread->unsubscribe();
$thread->isSubscribed();
```

<a name="batched-messages"></a>
### Batched Messages

When new messages arrive while a turn is still running, AiDialog collects them into the next turn instead of dropping them. The newest non-scheduled message drives the next turn; the rest are available through the driving message:

```php
public function handleMention(Message $message): void
{
    foreach ($message->others() as $other) {
        // Messages batched with the driving message, driver excluded...
    }

    foreach ($message->batch() as $batched) {
        // Whole turn, driver last: [...others, driver]...
    }
}
```

<a name="combining-agents-and-handlers"></a>
### Combining Agents and Handlers

An agent bot can pair with a handler for events the agent should not answer alone, such as slash commands or button clicks. Register the handler on the same bot; AiDialog tries the handler first and falls back to the agent only when the handler does not claim the event and the message addresses the bot:

```php
$registrar->agent('support', SupportAgent::class)
    ->handler(SupportCommands::class)
    ->connection('slack');
```

Use this shape when the agent owns the conversation but commands, actions, or reactions need deterministic PHP code. Approval buttons are still handled automatically.

Your handler receives every event type covered by the contracts it implements. The agent continues to receive all remaining mentions, direct messages, messages in subscribed threads and bot-started threads, button clicks, and scheduled or prompted turns. If your handler implements `HandlesFallback`, `handleFallback` receives only events that neither the handler nor the agent claims.

Keep in mind that `HandlesMessages` catches every message not claimed by another handler contract, including mentions and direct messages. If your handler implements `HandlesMessages`, the agent will answer only button clicks and scheduled or prompted turns.

Shared stateless commands (`/help`) ship in the shared registry. The shared `/new` command starts a fresh agent conversation for the current thread on chat transports (`/new` on Slack and Telegram, `@bot new` on RocketChat). Mount it once on the host:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiInteraction\InteractionCommand\Commands;
use Crustum\AiDialog\Routing\NewConversationCommand;

AiDialog::container()->get(Commands::class)->addCommand(new NewConversationCommand());
```

A handler-owned `new` command wins when present. Otherwise the shared command starts a fresh conversation and confirms. Web threads switch through the chat UI. Terminal has its own built-in `/new`.

<a name="threads"></a>
## Threads

A `Thread` represents one conversation: a Slack channel thread, a Telegram chat or topic, a GitHub issue, a GitLab issue or merge request discussion, a RocketChat room thread, a web chat, or a terminal session. Inside an AI tool, access the active thread through `ThreadContext`. To post outside a turn, such as from a queued job, fetch a thread with `thread` on any bot. Pass the connection name, a channel id or name, and an optional thread id. Without a thread id, AiDialog posts directly to the channel, which GitHub and GitLab do not support:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

$registrar = AiDialog::container()->get(BotRegistrar::class);

$channel = $registrar->get('support')->thread('slack', '#support');

$thread = $registrar->get('support')->thread('slack', '#support', '1712345678.000100');

$issue = $registrar->get('support')->thread('github', 'acme/handbook', '42');

$review = $registrar->get('support')->thread('gitlab', 'acme/handbook', 'mr:17:abc123');
```

`get()` returns any registered bot, whether it is an agent bot or a handler bot. As with `in` on a scheduled turn, `thread` resolves channel names such as `#support` to their platform id.

To reply to a thread later, such as when a long-running job completes, store the thread `connection`, `channel()->id()`, and `id` values and pass them back to `thread`:

```php
$order->chat_connection = $thread->connection();
$order->chat_channel = $thread->channel()->id();
$order->chat_thread = $thread->id();

$registrar->get('support')
    ->thread($order->chat_connection, $order->chat_channel, $order->chat_thread)
    ->send('Your order has shipped.');
```

<a name="sending-messages"></a>
### Sending Messages

Call `send` with a string, a `Markdown` instance, or a card. It returns a `SentMessage` instance:

```php
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Card\Text;
use Crustum\AiInteraction\Markdown;

$thread->send('Deployment complete.');

$thread->send(Markdown::new('**Deployed**. See the [release notes](https://example.com).'));
$thread->send(Card::new('Deployment')->withChildren(Text::new('Done')));
```

To mention a user, interpolate `$thread->mention($user)` inside a `Markdown` message:

```php
$thread->send(Markdown::new('Reviewed by ' . $thread->mention($message->user())));
```

Mention returns `Markdown` so it renders on every platform.

Call `sendEphemeral` to send a message visible only to the user who triggered the event. On platforms without ephemeral messages, AiDialog sends the user a direct message instead, and inside a direct message it sends a regular reply. Outside a turn, pass the recipient as the second argument:

```php
$message->thread()->sendEphemeral('Only you can see this message.');

$thread->sendEphemeral('Only you can see this message.', $userId);
```

Because GitHub and GitLab support neither ephemeral messages nor direct messages, `sendEphemeral` throws `UnsupportedCapabilityException` on GitHub and GitLab. Calling it without a recipient throws `Unable to send an ephemeral message without a recipient.`

<a name="editing-deleting-and-reacting"></a>
### Editing, Deleting, and Reacting

You can edit, delete, and react to the `SentMessage` returned by `send`:

```php
use Crustum\AiDialog\Enum\Emoji;

$sent = $thread->send('Working on it...');

$sent->edit('All done!');
$sent->addReaction(Emoji::ThumbsUp);
$sent->removeReaction(Emoji::ThumbsUp);
$sent->delete();
```

You can also react directly to an incoming `Message` in a handler, such as to acknowledge that your bot received it:

```php
$message->addReaction(Emoji::Eyes);
```

When you only have a message id, such as `$action->messageId()` from an `Action` or `Reaction` event, call `edit`, `delete`, `addReaction`, or `removeReaction` on the thread:

```php
$thread->edit($messageId, 'All done!');

$thread->addReaction($messageId, Emoji::ThumbsUp);
```

Alongside `Emoji` enum cases, reaction methods accept an emoji character or shortcode such as `'👀'` or `'eyes'`. Each platform limits which reactions bots can use. `ThumbsUp`, `ThumbsDown`, `Heart`, `Party`, and `Eyes` work across Slack, Telegram, GitHub, and GitLab. GitLab stores them as award emoji (`thumbsup`, `thumbsdown`, and friends). `Emoji::parse()` accepts emoji or shortcodes, `unicode()` and `shortcode()` normalize. Message reactions with a missing id throw `InvalidIdentifierException`.

> [!NOTE]
> Telegram allows one reaction per message from your bot, so adding a new reaction replaces the previous one.

<a name="typing-indicators"></a>
### Typing Indicators

Call `updateStatus` to show the platform typing indicator and `clearStatus` to hide it. Slack and terminal chat also display the status text you pass, defaulting to "is thinking..." when omitted. Slack shows status text only inside threads, Telegram and Teams ignore the text, and on platforms without typing indicators such as GitHub and GitLab, both methods do nothing:

```php
use Crustum\AiDialog\Enum\ThreadStatus;

$thread->updateStatus(ThreadStatus::Thinking);
$thread->updateStatus('Searching the docs...');

$thread->clearStatus();
```

Agents show typing automatically through the agent runner. Unsupported drivers ignore status updates silently.

<a name="thread-metadata"></a>
### Thread Metadata

Each thread can persist key-value metadata in your database so your bot can keep state across turns:

```php
$thread->putMeta('step', 'awaiting-order-number');

$step = $thread->meta('step', 'start');

$thread->forgetMeta('step');
```

Pass a default value as the second argument to `meta` when the key might not exist yet. Calling `meta()` with no name returns the whole map.

<a name="message-history"></a>
### Message History

Call `messages` to retrieve up to 500 messages from the thread, newest first. Pass the oldest message id you have read as `cursor` to page further back. Telegram webhook and polling drivers and the Teams driver do not implement history; AiDialog returns the messages stored in your database for that thread instead, and also falls back to stored history when a supporting driver yields nothing:

```php
foreach ($thread->messages(limit: 20) as $message) {
    // ...
}

$older = $thread->messages(limit: 20, cursor: $message->id());
```

Call `users` to list the human participants in the thread, excluding bots, and `attachments` to list every attachment AiDialog stored for the thread. Call `getUser` to look up a user details, which returns `null` on platforms that do not support user lookups:

```php
$user = $thread->getUser($userId);
```

RocketChat maps thread replies through `tmid` and falls back through channel, group, and instant-message history.

<a name="channels-and-direct-messages"></a>
### Channels and Direct Messages

To post in the parent channel instead of replying inside the thread, call `forChannel`, which returns a `Thread` targeting the channel itself with a null id and no capability check. Because every GitHub comment lives on an issue or pull request, and every GitLab note lives on an issue or merge request, channel sends fail downstream on GitHub and GitLab:

```php
$thread->forChannel()->send('Deployment v2.0 is live.');
```

Call `channel` to get a `Channel` instance with `id`, `name`, `memberCount`, and `isDirectMessage` methods. `id` is always a string; only `name`, `memberCount`, and `isDirectMessage` return `null` when the platform does not supply them.

```php
$channel = $thread->channel();

$channel->id();
$channel->name();
$channel->memberCount();
$channel->isDirectMessage();
```

```php
$forChannel = $thread->forChannel();
```

To start a direct message with a user, call `directMessage` on the bot:

```php
$dm = AiDialog::container()->get(BotRegistrar::class)->get('support')
    ->directMessage('slack', $userId)
    ->send('Your export is ready.');
```

On Telegram, your bot can send a direct message only to a user who has already started a chat with it. `BotRegistrar::directMessage()` throws when the driver does not support direct messages.

<a name="capabilities"></a>
### Capabilities

Each platform supports a different set of features. AiDialog throws `UnsupportedCapabilityException` if you edit, delete, react, send an attachment, send an ephemeral message, or open a direct message on a platform that does not support it. Check support ahead of time with `supports` and the `Capability` enum:

```php
use Crustum\AiDialog\Enum\Capability;

if ($thread->supports(Capability::EditMessage)) {
    $sent->edit('Updated.');
}
```

This table shows which platforms support the most common `Capability` enum cases:

| Capability | Slack | Slack Socket | Telegram | Telegram Poll | GitHub | GitLab | RocketChat | RocketChat Socket | Teams | Web | Terminal |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `EditMessage` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | No |
| `DeleteMessage` | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | Yes | No | No |
| `AddReaction` | Yes | Yes | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `RemoveReaction` | Yes | Yes | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `UpdateStatus` | Yes | Yes | Yes | Yes | No | No | No | No | Yes | No | Yes |
| `SendAttachment` | Yes | Yes | Yes | Yes | No | No | No | No | No | No | No |
| `DownloadAttachment` | Yes | Yes | Yes | Yes | No | No | No | No | No | No | No |
| `SendEphemeralMessage` | Yes | Yes | No | No | No | No | No | No | No | No | No |
| `OpenDirectMessage` | Yes | Yes | Yes | Yes | No | No | No | No | No | No | No |
| `ListMessages` | Yes | Yes | No | No | Yes | Yes | Yes | Yes | No | No | No |
| `GetUser` | Yes | Yes | No | No | Yes | Yes | No | No | No | No | No |
| `GetChannel` | Yes | Yes | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `FindChannel` | Yes | Yes | Yes | Yes | Yes | Yes | No | No | No | No | No |
| `FindUser` | Yes | Yes | No | No | Yes | Yes | No | No | No | No | No |

<a name="cards"></a>
## Cards

Cards are structured messages that each driver renders natively. Slack receives Block Kit blocks, Telegram receives formatted text with an inline keyboard, GitHub receives GitHub Flavored Markdown, GitLab receives GitLab Flavored Markdown (notes up to 1 MiB, mentions rendered natively, verbatim `body` via `raw['gitlab']['body']`), and Teams receives Adaptive Cards. On the `web` connection, cards render only their fallback text without buttons or menus. The Card model lives in `Crustum\AiInteraction\Card` and is shared across AiDialog and AiInteraction. Use `::new()` factories (public constructors also exist) and note elements are immutable: every `with*` method clones and returns a new instance.

```php
use Crustum\AiInteraction\Card\Actions;
use Crustum\AiInteraction\Card\Button;
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Card\Fields;
use Crustum\AiInteraction\Card\Field;
use Crustum\AiInteraction\Card\Image;
use Crustum\AiInteraction\Card\Section;
use Crustum\AiInteraction\Card\Text;

$card = Card::new('Order #123')
    ->withSubtitle('Needs review')
    ->withChildren(
        Text::new('**Total:** $42.00'),
        Image::new('https://example.com/thumb.png', 'Order thumbnail'),
        Fields::new(Field::new('Status', 'Pending')),
        Section::new(Text::new('Ship today?')),
        Actions::new(
            Button::new('approve')->withLabel('Approve'),
            Button::new('reject')->withLabel('Reject'),
        ),
    )
    ->withFallback('Order #123 needs review');

$thread->send($card);
```

Available elements are `Card`, `Text`, `Image`, `Fields` with `Field`, `Table` with headers, rows, and caption, `Section`, `Divider`, `Link`, `Actions` with `Button`, `LinkButton`, `Select`, and `RadioSelect` (`RadioSelect` allows at most 10 options vs 100 for `Select`). `Text::new($text)` takes text only; call `->asRaw()` for unescaped mode. `Button::new($id)` defaults the label to the id; use `withLabel()` and `withValue()`. `LinkButton::new($label, $url)` opens a URL. `Select::option($label, $value, $description?)` builds menu options. `fallbackText()` resolves from the explicit value, then the title, then the first non-empty child, else an empty string. Empty titles, subtitles, and fallbacks fail validation; `Table` requires header-count match and non-empty caption; empty `Actions` groups and empty option labels fail validation.

Limits are enforced: at most 25 controls per `Actions`, 100 options per `Select`, 20 columns and 100 rows per `Table`. Invalid ids, labels, non-HTTPS callback URLs, and bad links throw `InvalidCardException`.

Slack shows the fallback text in notifications, while other platforms use it when a card has no visible content. If you omit fallback text, AiDialog falls back to the card title.

Cards and their elements are immutable. Methods such as `withLabel`, `withValue`, `primary`, and `danger` return a new instance, so chain them or assign the returned instance to a variable.

Clicking a `Button` passes an `Action` event to `handleAction` with `actionId()`, `value()`, and `messageId()`. Typically you edit the card after handling the click so the buttons cannot be clicked again:

```php
use Crustum\AiDialog\BotEvent\Action;

public function handleAction(Action $action): void
{
    if ($action->actionId() !== 'approve-refund') {
        return;
    }

    $order = $this->Orders->get($action->value());
    $this->Orders->refund($order);

    if ($action->messageId() !== null) {
        $action->thread()->edit($action->messageId(), "Refund for order #{$action->value()} approved.");
    }
}
```

To forward clicks to another application instead of handling them in your bot, call `withCallbackUrl()` with a public HTTPS URL. AiDialog posts each click from a queued job, and chaining `once()` delivers only the first click:

```php
use Crustum\AiInteraction\Card\Button;

Button::new('approve-refund')
    ->withLabel('Approve')
    ->withCallbackUrl('https://example.com/webhooks/refunds')
    ->once();
```

Each callback request sends a JSON body containing `type`, `actionId`, `value`, `user`, `threadId`, `messageId`, and `deliveryId`. The `deliveryId` value, which also appears in the `AiDialog-Delivery` header, stays identical across retries so you can deduplicate deliveries.

AiDialog caches callback buttons for 30 days. After the first click on a `once` button, or once a button expires, clicks fall back to your bot as normal `Action` events, so `handleAction` should ignore action IDs it does not expect.

AiDialog signs every callback request using `AiDialog.callbacks.signing_secret` (`AI_DIALOG_CALLBACKS_SIGNING_SECRET`), which must be set to a dedicated random secret. Sending a callback button without this secret throws at send time. If the receiving application also uses AiDialog, resolve `VerifyCallbackSignatureMiddleware` from the container and attach it to the endpoint. It responds with `403` when the signature is invalid, the timestamp is more than five minutes off, or a nonce is replayed. Pass a number of seconds as a middleware parameter to tighten or extend the timestamp window:

```php
// In config/routes.php
$builder->connect('/webhooks/refunds', ['controller' => 'Refunds', 'action' => 'receive'])
    ->setMiddleware(['aidialog.callbacks:60']);
```

If the receiving application does not use AiDialog, store the shared secret as `AiDialog.callbacks.signing_secret` and verify `AiDialog-Signature` yourself. The header holds `v1=` followed by the HMAC SHA-256 hash of `AiDialog-Timestamp`, `AiDialog-Nonce`, and the raw request body joined by periods. Reject requests whose `AiDialog-Timestamp` is too old:

```php
// In config/routes.php
$payload = $request->getHeaderLine('AiDialog-Timestamp') . '.' . $request->getHeaderLine('AiDialog-Nonce') . '.' . (string)$request->getBody();

$signature = 'v1=' . hash_hmac('sha256', $payload, (string)Configure::read('AiDialog.callbacks.signing_secret'));

if (!hash_equals($signature, $request->getHeaderLine('AiDialog-Signature'))) {
    throw new ForbiddenException('Invalid signature.');
}

if (abs(time() - (int)$request->getHeaderLine('AiDialog-Timestamp')) > 300) {
    throw new ForbiddenException('Stale timestamp.');
}
```

Card action callbacks expire after 30 days (`AiDialog.callbacks.ttl`, default 2592000). Clicking an expired or unknown callback falls back to a normal `Action` dispatch. The `once()` modifier deletes the token after the first click. Rendering without an ambient thread and non-public callback destinations throw. Callback delivery signs each request with `AiDialog.callbacks.signing_secret`; missing secrets throw at send time. Job and middleware headers use the `AiDialog-*` scheme (`AiDialog-Delivery`, `AiDialog-Timestamp`, `AiDialog-Nonce`, `AiDialog-Signature`) with `v1=HMAC-SHA256(ts.nonce.body)` and a 5-minute tolerance. Only `X-Converse-Follow-Window-Milliseconds` keeps its name because the kept frontend stream reader consumes it. RocketChat renders `Actions` as numbered reply lists; button clicks do not round-trip without an Apps engine.

<a name="handling-button-clicks"></a>
### Handling Button Clicks

Handle button clicks with `HandlesActions`. Each click arrives as an `Action` event with `actionId()`, `value()`, and `messageId()`. Edit the original message after handling when the platform supports it:

```php
use Crustum\AiDialog\BotEvent\Action;
use Crustum\AiDialog\Contract\HandlesActions;

public function handleAction(Action $action): void
{
    match ($action->actionId()) {
        'approve' => $action->thread()->send('Approved.'),
        default => $action->thread()->send("Unknown action [{$action->actionId()}]."),
    };
}
```

Register callbacks with `withCallbackUrl()` before sending. The registry stores the delivery token as `value = __cb:<token>` and prepares the shared renderer. The payload uses `actionId` and `value` keys.

<a name="menus"></a>
### Menus

`Select` and `RadioSelect` elements also send an `Action` event when a user chooses an option. `actionId` returns the menu id, and `value` returns the selected option value:

```php
use Crustum\AiInteraction\Card\Actions;
use Crustum\AiInteraction\Card\Select;

Actions::new(
    Select::new('priority')
        ->withPlaceholder('Choose a priority')
        ->option('High', 'high')
        ->option('Low', 'low'),
);
```

Slack renders `Select` as a dropdown menu and `RadioSelect` as radio buttons. Telegram renders each option as a button, Teams renders `Select` as a dropdown and `RadioSelect` as radio buttons with a submit button, and GitHub and GitLab render the options as text.

<a name="link-buttons"></a>
### Link Buttons

Use `LinkButton` when a button should open a URL directly in the user browser instead of sending an `Action` event to your bot:

```php
use Crustum\AiInteraction\Card\LinkButton;

LinkButton::new('View the order', 'https://example.com/orders/1042');
```

<a name="raw-platform-payloads"></a>
### Raw Platform Payloads

When you need platform-specific formatting beyond what `Card` provides, pass the driver name and raw payload to `withRaw`. Other platforms still render the standard card:

```php
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Card\Text;

Card::new('Release notes')
    ->withChildren(Text::new('Version 2.0 has shipped.'))
    ->withRaw('slack', ['blocks' => [
        ['type' => 'section', 'text' => ['type' => 'mrkdwn', 'text' => '*Version 2.0* has shipped.']],
    ]]);
```

For GitHub, put the comment Markdown in the raw payload `body` key:

```php
->withRaw('github', ['body' => "> [!TIP]\n> **Version 2.0** has shipped."]);
```

For GitLab, put the note Markdown in the raw payload `body` key:

```php
->withRaw('gitlab', ['body' => 'Version 2.0 has shipped.']);
```

For Teams, pass the Adaptive Card itself as the raw payload:

```php
->withRaw('teams', [
    'type' => 'AdaptiveCard',
    'version' => '1.5',
    'body' => [['type' => 'TextBlock', 'text' => '**Version 2.0** has shipped.', 'wrap' => true]],
]);
```

<a name="attachments"></a>
## Attachments

Read files users send from the message attachment list. Each attachment exposes a name, a MIME type, and contents, and can stage itself under the configured filesystem:

```php
foreach ($message->attachments() as $attachment) {
    $attachment->name();
    $attachment->mimeType();
    $attachment->contents();
    $attachment->store('invoices/' . $attachment->name());
}
```

Limits are 5 files and 10 MB per message by default (`AiDialog.attachments.max_files`, `AiDialog.attachments.max_bytes`). The default MIME list allows `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `application/pdf`, `text/plain`, and `text/csv`, with `image/*` wildcard matching and `finfo` content sniffing. Oversize files report `the file is too large`, over-count reports `too many files on one message`, and non-downloadable connections report `this connection cannot download files`. Unavailable files are listed through `unavailableAttachments()`.

GitHub implements neither download nor send contracts, so its attachment list is always empty. GitLab implements neither download nor send contracts either, so its attachment list is always empty too. Teams implements neither download nor send contracts either, so its attachment list is always empty too. The attachment filesystem must stay private; publicly reachable filesystems refuse to stage. Map extra filesystems through `AiDialog.attachments.filesystems`.

Send files with `sendAttachment`. Build attachments from storage, a local path, raw contents, or a remote URL (`fromUrl()` exists in both codebases):

```php
use Crustum\AiDialog\Attachment;

$thread->sendAttachment(
    Attachment::fromStorage('report.pdf'),
    'Monthly report.',
);

$thread->sendAttachment(
    Attachment::fromPath('/var/www/transcript.md'),
    'Transcript.',
);

$thread->sendAttachment(
    Attachment::fromContents("a,b\n1,2\n", 'export.csv', 'text/csv'),
    'Export.',
);

$thread->sendAttachment(
    Attachment::fromUrl('https://example.com/report.pdf', 'report.pdf'),
    'Remote report.',
);
```

`Attachment::fromPath()` reads from local disk and throws when unreadable; `contents()` throws when neither in-memory nor stored; `store($path, $filesystem = null)` stages under the given filesystem. Uploads validate with lowercased MIME, stripped parameters, and `fnmatch` wildcards; an empty `mime_types` list disables staging. `ListMessages` falls back to stored history when the driver lacks history and when it yields nothing. `GetUser` caches found users for 3600s and missing for 300s. Callback registration is skipped when a raw platform payload already exists, which is why `withRaw('github', ['body' => ...])` or `withRaw('gitlab', ['body' => ...])` bypasses callbacks. Callback delivery times out after `AiDialog.callbacks.timeout` seconds (default 10), throws on non-2xx, and requires a public HTTPS destination.

<a name="web-chat"></a>
## Web Chat

The frontend is the `@laravel/converse`, `@laravel/converse-react`, and `@laravel/converse-vue` packages. The backend implements the Agent User Interaction protocol with the shipped `Chat`, `useChat`, composer, and approval UI.

Web routes live under `/ai-dialog/web/{bot}/{connection}` with `send`, `stream`, `cancel`, and `file` actions. Connection `middleware` from `AiDialog.connections.{name}.middleware` applies per-route on all four web routes. Account routes live under `/ai-dialog/accounts/*` with `AiDialog.accounts.middleware`.

<a name="rendering-the-chat"></a>
### Rendering the Chat

AiDialog can also power a chat directly inside your application web pages. A web chat pairs a bot registered on the `web` connection with the `Chat` component from `@laravel/converse-react` or `@laravel/converse-vue`.

Register your bot on the `web` connection:

```php
$registrar->agent('assistant', Assistant::class)
    ->connection('web');
```

Any agent on the `web` connection must use `RemembersConversationsTrait`, because AiDialog reads the browser message transcript from the agent stored conversation.

Handler bots work on the `web` connection too. Every web message arrives as a direct message, and a handler that implements neither `HandlesDirectMessages` nor `HandlesMessages` receives them in `handleMention`.

The `web` connection registers routes for sending messages, streaming events, downloading attachments, and cancelling turns. Those routes apply every middleware listed under `AiDialog.connections.{name}.middleware`, default `[]`. Your bot middleware runs on web turns as well. Connection middleware is applied per-route on all four web routes. The stream route keeps its throttle after them.

Next, pass the chat props to your Inertia page. With `crustum/inertia-cakephp` use `inertia()` as in the host `ChatController`:

```php
// In src/Controller/ChatController.php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;
use Crustum\InertiaCakephp\Page\PageFactory;

class ChatController extends InertiaAppController
{
    /**
     * Actions exempt from FormProtection token checks.
     *
     * @var array<int, string>
     */
    protected const array UNLOCKED_ACTIONS = ['new'];

    /**
     * Render the chat page.
     */
    public function index(): ?PageFactory
    {
        $this->viewBuilder()->setLayout('inertia');
        $registrar = AiDialog::container()->get(BotRegistrar::class);
        $new = (bool)$this->request->getSession()->consume('new_conversation');

        return $this->inertia('Chat', [
            'chat' => $registrar->chat('assistant', new: $new),
        ]);
    }

    /**
     * Start a new conversation.
     */
    public function new(): ?\Cake\Http\Response
    {
        $this->request->getSession()->write('new_conversation', true);

        return $this->redirect(['action' => 'index']);
    }
}
```

Those props include the authenticated user latest thread with the bot and the URLs for the bot endpoints. Protect the page route with authentication so a signed-in user owns the chat. Calling `chat()` without an authenticated user throws `UnauthorizedException`. The bot web routes apply `AiDialog.connections.{name}.middleware` per-route; they answer `401` only when the host adds authentication there (default `middleware: []` does not enforce auth by itself).

```php
// In config/routes.php
$builder->connect('/chat', ['controller' => 'Chat', 'action' => 'index'])
    ->setMiddleware(['auth']);
$builder->connect('/chat/new', ['controller' => 'Chat', 'action' => 'new'])
    ->setMiddleware(['auth']);
```

Install the frontend package for your framework:

```shell
npm install @laravel/converse-react
```

```shell
npm install @laravel/converse-vue
```

Finally, render the `Chat` component with the `chat` prop from your page. Its render prop or slot exposes the thread `messages`, a `composer` for the user draft, and `isAwaitingContent`. Calling `composer.submit` sends and clears the draft, while `composer.clear` empties it without sending. `isAwaitingContent` returns `true` while a reply has started with no content yet, so you can show a "Thinking..." indicator:

::: code-group

```tsx [React]
import { Chat } from "@laravel/converse-react";
import type { ChatPayload } from "@laravel/converse-react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    return (
        <Chat chat={chat}>
            {({ messages, composer, isAwaitingContent }) => (
                <>
                    {messages.map((message) => (
                        <div key={message.key}>
                            <strong>{message.role}</strong>
                            <p>{isAwaitingContent(message) ? "Thinking..." : message.content}</p>
                        </div>
                    ))}

                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            composer.submit();
                        }}
                    >
                        <input
                            value={composer.draft}
                            onChange={(event) => composer.setDraft(event.target.value)}
                        />

                        <button type="submit">Send</button>
                    </form>
                </>
            )}
        </Chat>
    );
}
```

```vue [Vue]
<script setup lang="ts">
import { Chat } from "@laravel/converse-vue";
import type { ChatPayload } from "@laravel/converse-vue";

defineProps<{ chat: ChatPayload }>();
</script>

<template>
    <Chat :chat="chat" v-slot="{ messages, composer, isAwaitingContent }">
        <div v-for="message in messages" :key="message.key">
            <strong>{{ message.role }}</strong>
            <p>{{ isAwaitingContent(message) ? "Thinking..." : message.content }}</p>
        </div>

        <form @submit.prevent="composer.submit()">
            <input v-model="composer.draft" />
            <button type="submit">Send</button>
        </form>
    </Chat>
</template>
```
:::

Chat props paginate at 50 messages per page with Inertia scroll and cursor support. Handler bots send `{streaming}` state; agent bots send `{streaming, approvals, retry}`. Message parts, usage, and citations come from the stored transcript. The frontend derives citation hosts, message keys, and pending-approval interrupts.

Each message `content` property holds its full text. When a turn includes tool calls or reasoning, render `message.parts` instead to display each piece in the order it arrived. Unlike `isAwaitingContent`, `isAwaitingNextPart` also returns `true` after a tool call finishes while the model prepares its next part, so you can keep a "Thinking..." indicator visible below the parts until the reply resumes.

Tools run by the AI provider itself, such as `WebSearch` or `WebFetch`, appear as a single `provider-tool` part per call with `{type: custom, name: provider-tool, value: {provider, itemId, type, data, status: completed|result_received}}`. The chat derives `toolName` and running vs complete vs error presentation from that value.

Each message `citations` array lists every cited source once. Each entry provides `title`, `url`, and `host`, so you can display citations below the reply.

To scroll each new prompt to the top of the transcript as the reply streams in, check out scrolling the transcript below.

The chat `status` value tracks the current state: `ready`, `submitted`, `streaming`, `resuming`, or `error`. For example, show a status message while `status` is `submitted` or `streaming`:

::: code-group

```tsx [React]
<Chat chat={chat}>
    {({ messages, composer, status }) => (
        <>
            {/* ... */}

            {(status === "submitted" || status === "streaming") && <p>Answering...</p>}
        </>
    )}
</Chat>
```

```vue [Vue]
<Chat :chat v-slot="{ messages, composer, status }">
    <!-- ... -->

    <p v-if="status === 'submitted' || status === 'streaming'">Answering...</p>
</Chat>
```

:::

Because messages sent mid-turn are queued automatically, you do not need to disable the input while the bot is replying.

A message `id` updates to the persisted database ID once the turn finishes, while `key` stays constant. Always key rendered messages by `message.key` so React or Vue does not remount them at the end of a turn.

AiDialog streams Markdown to the browser rather than HTML. While a reply is streaming, its Markdown can be temporarily incomplete, such as an unclosed link. Pass `message.content` to `renderStreamingMarkdown`, which escapes unsafe input and returns HTML safe for `dangerouslySetInnerHTML` in React or `v-html` in Vue:

::: code-group

```tsx [React]
import { renderStreamingMarkdown } from "@laravel/converse-react";

{messages.map((message) => (
    <div
        key={message.key}
        dangerouslySetInnerHTML={{ __html: renderStreamingMarkdown(message.content) }}
    />
))}
```

```vue [Vue]
<script setup lang="ts">
import { renderStreamingMarkdown } from "@laravel/converse-vue";
</script>

<template>
    <div
        v-for="message in messages"
        :key="message.key"
        v-html="renderStreamingMarkdown(message.content)"
    />
</template>
```

:::

<a name="scrolling-the-transcript"></a>
#### Scrolling the Transcript

Like most AI chat interfaces, `Chat` can scroll each new user prompt to the top of the transcript and anchor it there while the reply streams below it. The user reads the answer from its first line rather than chasing the bottom of the screen.

To enable this behavior, attach `composer.container` as the `ref` on your scrollable transcript element, add `promptAttribute` to every user message element, and place an empty element with `composer.spacerStyle` at the end of the transcript. The spacer creates enough room at the bottom for the newest prompt to scroll to the top.

Because the transcript container scrolls instead of the page, full-page chats place the scrollable container above the form in a flex column filling the viewport:

::: code-group

```tsx [React]
import { promptAttribute } from "@laravel/converse-react";

<div className="flex h-dvh flex-col">
    <div ref={composer.container} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
        {messages.map((message) => (
            <div key={message.key} {...(message.role === "user" ? { [promptAttribute]: "" } : {})}>
                {message.content}
            </div>
        ))}

        <div style={composer.spacerStyle} />
    </div>

    <form>{/* ... */}</form>
</div>
```

```vue [Vue]
<script setup lang="ts">
import { promptAttribute } from "@laravel/converse-vue";
</script>

<template>
    <div class="flex h-dvh flex-col">
        <div :ref="composer.container" class="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
            <div
                v-for="message in messages"
                :key="message.key"
                v-bind="message.role === 'user' ? { [promptAttribute]: '' } : {}"
            >
                {{ message.content }}
            </div>

            <div :style="composer.spacerStyle" />
        </div>

        <form><!-- ... --></form>
    </div>
</template>
```

:::

Inside a layout that renders a header, size the column to fill the space below the header instead of the full viewport.

By default, `Chat` anchors each new prompt 24 pixels below the top of the scrollable container. Change that offset with `scroll-padding-top` on the scrollable element. Because `Chat` reads the property for each new prompt, the offset can respond to breakpoints:

::: code-group

```tsx [React]
<div ref={composer.container} className="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

```vue [Vue]
<div :ref="composer.container" class="overflow-y-auto scroll-pt-6 md:scroll-pt-12">
```

:::

You may also pass a pixel number to the `anchorOffset` prop on `Chat`, which overrides the CSS property:

::: code-group

```tsx [React]
<Chat chat={chat} anchorOffset={48}>
```

```vue [Vue]
<Chat :chat :anchor-offset="48">
```

:::

Whether you use `scroll-padding-top` or `anchorOffset`, leave at least that much gap between messages so the previous message stays out of view. The `gap-6` utility above matches the default 24-pixel offset.

To disable prompt anchoring altogether, such as in a compact sidebar chat, pass `false` to the `anchorPrompts` prop on `Chat`.

<a name="running-web-turns"></a>
### Running Web Turns

The `web` connection is configured in `config/ai_dialog.php`:

```php
'web' => [
    'driver' => 'web',
    'middleware' => [],
    'guests' => env('AI_DIALOG_WEB_GUESTS', false),
    'run_timeout' => env('AI_DIALOG_TURN_TIMEOUT', 60),
    'transport' => env('AI_DIALOG_WEB_TRANSPORT', 'stream'),
],
```

By default, AiDialog dispatches each web turn to your queue, so a queue worker must be running. Each turn can run for up to `AI_DIALOG_TURN_TIMEOUT` seconds, unless you override it per connection with `run_timeout`.

> [!WARNING]
> Your queue connection `retry_after` value must be greater than this timeout. Otherwise, AiDialog throws an exception when a user sends a message.

When your application uses the `inline` dispatch mode, AiDialog runs the turn in the current process, so no queue worker is required. Locally, expose the app through a tunnel when webhooks are needed. The turn timeout is not enforced for turns running after the response.

<a name="streaming-and-polling"></a>
#### Streaming and Polling

By default, the browser reads each turn events over a server-sent event stream, holding a PHP worker open while the turn runs. To avoid tying up PHP workers during long turns, switch to polling with `AI_DIALOG_WEB_TRANSPORT`:

```ini
AI_DIALOG_WEB_TRANSPORT=poll
```

With polling, the browser checks for new events every 2 seconds, or every `poll_interval` seconds if configured on the connection, so answers arrive in short chunks instead of token by token. You can also set the transport for a single bot with `poll()` or `stream()`, passing an optional interval in seconds:

```php
$registrar->agent('assistant', Assistant::class)
    ->connection('web')
    ->poll(5);
```

AiDialog limits each user to following a thread stream 10 times per minute so one visitor cannot tie up workers by repeatedly reopening streams. Polling and catch-up requests are not rate-limited. The limit is wired in `config/routes.php` with Cake `RateLimitMiddleware` (window 60, cache `aidialog`, `headers => false`):

```php
// In config/routes.php (already wired by the plugin)
use Cake\Core\Configure;
use Cake\Http\Middleware\RateLimitMiddleware;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;
use Psr\Http\Message\ServerRequestInterface;

$builder->registerMiddleware('aidialog.stream-throttle', new RateLimitMiddleware([
    'window' => 60,
    'cache' => 'aidialog',
    'headers' => false,
    'limitCallback' => fn(): int => (int)Configure::read('AiDialog.streamRateLimit.limit', 10),
    'identifierCallback' => function (ServerRequestInterface $request): string {
        $params = $request->getAttribute('params', []);
        $bot = (string)($params['bot'] ?? '');
        $connection = (string)($params['connection'] ?? '');
        $thread = (string)($params['thread'] ?? '');

        try {
            $registrar = AiDialog::container()->get(BotRegistrar::class);

            if ($bot !== '' && $registrar->has($bot)) {
                $registered = $registrar->get($bot);

                if ($connection !== '' && $registered->hasConnection($connection)) {
                    $driver = $registrar->webConnection($bot, $connection);
                    $owner = $driver->owner($request, $registrar->webUser($request, $driver), $registered);

                    if (is_string($owner) && $owner !== '') {
                        return implode('|', [$owner, $bot, $connection, $thread]);
                    }
                }
            }
        } catch (Throwable) {
        }

        $server = $request->getServerParams();

        return 'ip:' . ($server['REMOTE_ADDR'] ?? 'unknown') . '|' . $bot . '|' . $connection . '|' . $thread;
    },
    'skipCheck' => function (ServerRequestInterface $request): bool {
        $follow = $request->getQueryParams()['follow'] ?? true;

        if (!filter_var($follow, FILTER_VALIDATE_BOOL)) {
            return true;
        }

        try {
            $params = $request->getAttribute('params', []);
            $bot = (string)($params['bot'] ?? '');
            $connection = (string)($params['connection'] ?? '');
            $registrar = AiDialog::container()->get(BotRegistrar::class);

            if ($bot === '' || !$registrar->has($bot)) {
                return true;
            }

            $registered = $registrar->get($bot);

            if ($connection === '' || !$registered->hasConnection($connection)) {
                return true;
            }

            $options = $registrar->webConnection($bot, $connection)->options();
            $transport = $registered->webTransport();

            if ($transport instanceof WebTransport) {
                $options = $options->withTransport($transport, $registered->webIntervalSeconds());
            }

            return $options->transport() !== WebTransport::Stream;
        } catch (Throwable) {
            return true;
        }
    },
]));
```

To adjust this limit to 5 per minute per owner plus thread, write the limit to `Configure`:

```php
use Cake\Core\Configure;

Configure::write('AiDialog.streamRateLimit', ['limit' => 5]);
```

The key is already `owner|bot|connection|thread` where owner is `alias:key` for signed-in users (`Users:7`) and `session:visitor-id` for guests. The IP is used only for the second send-limit and the stream fallback, not for the owner. Your override runs on every stream request, and the plugin `skipCheck` already bypasses throttling for `follow=false` and for non-stream transports.

Because all web routes define `pass`, in your own middleware prefer passed params over the raw `params` attribute:

```php
$bot = (string)$request->getParam('bot', '');
$connection = (string)$request->getParam('connection', '');
$thread = (string)$request->getParam('thread', '');
```

<a name="limiting-turns"></a>
#### Limiting Turns

Because every turn can call your AI provider, AiDialog limits each user to 10 turns per minute per bot across all of their threads. Because a guest could start a new session to reset their per-session counter, AiDialog also caps all guests sharing an IP address at 30 turns per minute per bot. Rejected requests, such as duplicates or messages sent while a thread is locked, do not count against this limit.

Absent `AiDialog.turns.send_limits` builds these defaults; explicit `[]` disables them:

```php
// In config/ai_dialog.php
'turns' => [
    // ...
    // 'send_limits' => [],
    // 'send_limits' => function ($driver) {
    //     return [
    //         ['key' => 'owner|assistant|web', 'max' => 30, 'decay' => 60],
    //     ];
    // },
],
```

Each entry is `['key' => string, 'max' => int, 'decay' => int]` seconds. The default key is `owner|bot|connection` per owner plus `ip|bot|connection` per guest IP. Keying the limit by user and bot gives each bot a separate quota. Return `[]` to disable turn rate limiting. Because AiDialog checks the limit before a turn produces a response, send limits do not support `after` limits — a configured entry with `after` throws.

If your web connection uses a custom identity source, read the user from your `userResolver` closure instead of the default `identity` attribute. The limiter already keys guests by session plus IP, so custom resolvers work without extra wiring.

You may also combine a per-minute limit to stop bursts with a daily limit to cap per-user AI spend:

```php
use Cake\Core\Configure;

Configure::write('AiDialog.turns.send_limits', [
    ['key' => 'owner|assistant|web', 'max' => 10, 'decay' => 60],
    ['key' => 'owner|assistant|web|daily', 'max' => 200, 'decay' => 86400],
]);
```

When a user exceeds the limit, AiDialog responds with `429`. The chat sets `errorCode` to `rate_limited` and populates `error` with how many seconds to wait. `Chat` automatically re-queues that message along with any messages sent while waiting, then sends them once the cooldown ends. `waitingUntil` holds the end timestamp in epoch milliseconds, and `waitingSeconds` counts down each second so you can display a live countdown:

::: code-group

```tsx [React]
{waitingSeconds !== null && <p>Sending again in {waitingSeconds}s.</p>}
```

```vue [Vue]
<p v-if="waitingSeconds !== null">Sending again in {{ waitingSeconds }}s.</p>
```
:::

AiDialog also caps each user at 3 concurrent running turns per bot across all of their threads, responding with `429` and the `concurrent_turn_limit` error code beyond that cap. Change the cap with `concurrent_turns` on your `web` connection in `config/ai_dialog.php`:

```php
'web' => [
    'driver' => 'web',
    // ...
    'concurrent_turns' => 5,
],
```

Set `concurrent_turns` to `0` to allow unlimited concurrent turns. Do not add Cake `RateLimitMiddleware` with `throttle` to the `web` connection `middleware` array, because it would also throttle stream, cancellation, and file download requests.

<a name="paginating-messages"></a>
### Paginating Messages

In an Inertia application, `registrar->chat()` loads the newest 50 messages as an Inertia scroll prop. Change the page size with `perPage`:

```php
'chat' => AiDialog::container()->get(BotRegistrar::class)->chat('assistant')->perPage(20),
```

To load older messages as the user scrolls up, spread `infiniteScrollProps` onto Inertia `InfiniteScroll` component, wrapping only the messages inside it:

::: code-group

```tsx [React]
import { InfiniteScroll } from "@inertiajs/react";

<Chat chat={chat}>
    {({ messages, infiniteScrollProps }) => (
        <InfiniteScroll {...infiniteScrollProps!}>
            {messages.map((message) => (
                <article key={message.key}>{message.content}</article>
            ))}
        </InfiniteScroll>
    )}
</Chat>
```

```vue [Vue]
<script setup lang="ts">
import { InfiniteScroll } from "@inertiajs/vue3";
</script>

<template>
    <Chat :chat v-slot="{ messages, infiniteScrollProps }">
        <InfiniteScroll v-bind="infiniteScrollProps!">
            <article v-for="message in messages" :key="message.key">
                {{ message.content }}
            </article>
        </InfiniteScroll>
    </Chat>
</template>
```
:::

Outside Inertia, there is no `infiniteScrollProps` key in the payload (`ChatProps::toArray()` returns `threadId,offset,endpoint,streamEndpoint,messages,interrupts,transcriptPath,capabilities,attachments`). The frontend treats a missing prop as `null` and shows only the newest page of messages. Because the `ChatProps` object implements `JsonSerializable`, you can also pass it to a Cake view or return it as JSON from a route.

<a name="starting-new-threads"></a>
### Starting New Threads

Pass `new: true` to `registrar->chat()` to start a fresh thread instead of resuming the user latest one. To build a "New conversation" button, add a POST route that flashes a flag to the session and redirects back to the chat, then forward that flag to `chat()`:

```php
// In config/routes.php
$builder->connect('/chat', ['controller' => 'Chat', 'action' => 'index']);
$builder->connect('/chat/new', ['controller' => 'Chat', 'action' => 'new']);
```

```php
// In src/Controller/ChatController.php
public function index(): ?PageFactory
{
    $this->viewBuilder()->setLayout('inertia');
    $new = (bool)$this->request->getSession()->consume('new_conversation');

    return $this->inertia('Chat', [
        'chat' => AiDialog::container()->get(BotRegistrar::class)->chat('assistant', new: $new),
    ]);
}

public function new(): ?\Cake\Http\Response
{
    $this->request->getSession()->write('new_conversation', true);

    return $this->redirect(['action' => 'index']);
}
```

Exempt the tokenless `new` action with `UNLOCKED_ACTIONS = ['new']`, as in the controller above.

Because the flashed value lasts for one request, the redirect opens a single new thread. Once the user sends a message in it, reloading the page resumes that new thread.

Pass `thread:` with a thread id (such as the sidebar `?thread=` query) to open that thread instead of the latest one. Unknown, malformed, or foreign ids fall back to the latest thread, and `new:` always wins:

```php
$thread = $this->request->getQuery('thread');

'chat' => AiDialog::container()->get(BotRegistrar::class)->chat(
    'assistant',
    new: $new,
    thread: is_string($thread) ? $thread : null,
),
```

On Inertia pages, wrap the button in Inertia `Form` component and reset `chat.messages` on submission. Otherwise, `InfiniteScroll` retains its scroll state across same-page visits and shows older messages from the previous thread:

::: code-group

```tsx [React]
import { Form } from "@inertiajs/react";

<Form action="/chat/new" method="post" options={{ reset: ["chat.messages"] }}>
    <button type="submit">New conversation</button>
</Form>
```

```vue [Vue]
<script setup lang="ts">
import { Form } from "@inertiajs/vue3";
</script>

<template>
    <Form action="/chat/new" method="post" :options="{ reset: ['chat.messages'] }">
        <button type="submit">New conversation</button>
    </Form>
</template>
```
:::

<a name="naming-threads"></a>
### Naming Threads

New agent conversations take the truncated first prompt as their title, or a generated title when `AiDialog.titles.generate` is enabled (the default). To rename threads from the transcript after the first exchange, call the titler when a turn finishes:

```php
use Cake\Event\EventInterface;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\Driver\Web\WebThreadTitler;
use Crustum\AiDialog\Enum\RunStatus;
use Crustum\AiDialog\Event\WebTurnFinished;

EventManager::instance()->on(function (EventInterface $event): void {
    if (!$event instanceof WebTurnFinished || $event->status() !== RunStatus::Completed) {
        return;
    }

    AiDialog::container()->get(WebThreadTitler::class)->renameIfFirstExchange($event->thread());
});
```

Configure the title agent and the user message threshold per bot, or through `AiDialog.titles.agent` and `AiDialog.titles.after` (defaults: transcript titles after one user message):

```php
$registrar->agent('assistant', Assistant::class)
    ->connection('web')
    ->titlesUsing(SessionTitleAgent::class)
    ->titleAfter(1);
```

Generation failures never break the turn, and a null result retries on the next one. Threads already named by a model keep their title.

<a name="sending-messages-from-the-browser"></a>
### Sending Messages From the Browser

Besides using `composer`, you can send a message programmatically with the chat `send` function. By default, messages sent while a turn is running wait in the browser until that turn finishes. `queued` exposes those pending messages, and reloading the page discards them because they live only in browser memory.

Control how mid-turn messages behave with the `queue` prop on `Chat`:

- `queue`: Hold the message until the current turn finishes. This is the default.
- `drop`: Discard the message.
- `interrupt`: Stop the current turn and send the new message.

For example, to interrupt an in-progress reply whenever the user sends a new message:

::: code-group

```tsx [React]
<Chat chat={chat} queue="interrupt">
```

```vue [Vue]
<Chat :chat queue="interrupt">
```
:::

`send` resolves to `false` when a message is dropped. Interrupted turns stop at the next streamed event, though your AI provider still bills for tokens already generated.

To let users stop a reply manually, call `cancel`. Any partial answer already streamed stays visible on screen.

A web chat reads updates from the server only while a turn is running, so messages sent from another browser tab or device normally appear on the next send or reload. To pull updates sooner, call `sync` through a ref on `Chat`:

::: code-group

```tsx [React]
import { Chat, type ChatPayload, type ChatRef } from "@laravel/converse-react";
import { useRef } from "react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    const conversation = useRef<ChatRef>(null);

    function onThreadChanged() {
        conversation.current?.sync();
    }

    return <Chat chat={chat} ref={conversation}>{/* ... */}</Chat>;
}
```

```vue [Vue]
<script setup lang="ts">
import { Chat, type ChatPayload } from "@laravel/converse-vue";
import { useTemplateRef } from "vue";

defineProps<{ chat: ChatPayload }>();

const conversation = useTemplateRef("conversation");

function onThreadChanged() {
    conversation.value?.sync();
}
</script>

<template>
    <Chat ref="conversation" :chat>
        <!-- ... -->
    </Chat>
</template>
```
:::

AiDialog dispatches `WebTurnAccepted` and `WebTurnFinished` as turns start and complete. Both events expose `thread` (`Thread`), `owner()` (`?EntityInterface` as `alias:key`, guest `session:visitor-id`), and `runId()` (`WebTurnFinished` also `status()`; `WebApprovalResolved::decisionFor()` falls back to `'*'`). Broadcast a lightweight ping on the owner private channel without sending any payload, since `sync` fetches the new events directly from the thread stream. Because `owner()` returns `null` for guests, broadcast only to signed-in users. With `crustum/broadcasting` the ping uses the Echo protocol on the page:

```php
use Cake\Event\EventInterface;
use Cake\Event\EventManager;
use Crustum\AiDialog\Event\WebTurnAccepted;
use Crustum\AiDialog\Event\WebTurnFinished;
use Crustum\Broadcasting\Broadcasting;

EventManager::instance()->on(function (EventInterface $event): void {
    if (!$event instanceof WebTurnAccepted && !$event instanceof WebTurnFinished) {
        return;
    }

    $owner = $event->owner();

    if ($owner === null) {
        return;
    }

    Broadcasting::private('Users:' . $owner->id)->event('ChatUpdated')->send();
});
```

Listen for `.ChatUpdated` with Echo on your page and call `onThreadChanged` (the `sync` ref helper above).

On `WebTurnAccepted`, `isFirstTurn()` returns `true` for the first message in a brand-new thread, which is useful when you want to refresh a sidebar list of conversations.

Send AG-UI payloads with `threadId`, `messages` with `id`, `role`, and `content`, optional `files`, and optional `resume` decisions:

```json
{
    "threadId": "01J...",
    "messages": [{"id": "m1", "role": "user", "content": "Hello."}],
    "resume": [{"interruptId": "i1", "decision": "approve"}]
}
```

The server answers 202 with `{threadId, runId, offset}`. Validation failures answer 422 with `{message, errors}`. Approval mismatches answer 409 with `{code: "approval_mismatch"}`. Duplicate turns answer 409, and busy threads answer 409 with `{threadId, runId, offset}` until the run finishes or is cancelled.

<a name="sending-files-from-the-browser"></a>
### Sending Files From the Browser

The composer can attach files alongside a message draft. Call `composer.addFiles` when the user picks or pastes files, `composer.removeFile` to detach one, and read `composer.files` to render the pending attachments. Submitting the composer sends the attached files with the draft:

::: code-group

```tsx [React]
<form
    onSubmit={(event) => {
        event.preventDefault();
        composer.submit();
    }}
>
    <input
        type="file"
        multiple
        accept={composer.accept}
        onChange={(event) => {
            composer.addFiles(event.target.files ?? []);
            event.target.value = "";
        }}
    />

    {composer.files.map((file, index) => (
        <button
            key={`${file.name}-${index}`}
            type="button"
            onClick={() => composer.removeFile(file)}
        >
            Remove {file.name}
        </button>
    ))}

    <input
        value={composer.draft}
        onChange={(event) => composer.setDraft(event.target.value)}
    />

    <button type="submit">Send</button>
</form>
```

```vue [Vue]
<script setup lang="ts">
function pickedFiles(event: Event): File[] {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);

    input.value = "";

    return files;
}
</script>

<template>
    <form @submit.prevent="composer.submit()">
        <input
            type="file"
            multiple
            :accept="composer.accept"
            @change="composer.addFiles(pickedFiles($event))"
        />

        <button
            v-for="(file, index) in composer.files"
            :key="`${file.name}-${index}`"
            type="button"
            @click="composer.removeFile(file)"
        >
            Remove {{ file.name }}
        </button>

        <input v-model="composer.draft" />

        <button type="submit">Send</button>
    </form>
</template>
```
:::

Clearing the file input after each selection lets the user pick the same file again.

`composer.accept` provides the allowed MIME types for the file input `accept` attribute. The composer also validates files against your attachment limits as they are added so invalid files are caught before upload, listing rejected files and their reasons in `composer.rejectedFiles`:

::: code-group

```tsx [React]
{composer.rejectedFiles.map(({ file, reason }, index) => (
    <p key={`${file.name}-${index}`}>
        {file.name}: {reason}
    </p>
))}
```

```vue [Vue]
<p
    v-for="({ file, reason }, index) in composer.rejectedFiles"
    :key="`${file.name}-${index}`"
>
    {{ file.name }}: {{ reason }}
</p>
```
:::

Because browsers infer MIME types from filenames alone, the composer lets text files and files without a reported MIME type pass to the server, where AiDialog inspects the file contents.

You may also pass files directly to `send`, and a message may contain files with no text:

```ts
send("Here is the receipt.", { files: [file] });
```

Attached files appear immediately on the user message as `file` parts. Their `url` property holds a browser object URL for newly sent files and a signed download URL for stored files. Signed URLs are accessible only to the thread owner and expire after `AiDialog.attachments.url_ttl` seconds (default 86400). The file controller serves images, audio, and video inline and other types as attachments, with `no-store` and sandbox policies. Browsers display images, audio, and video inline and download other file types.

AiDialog saves browser uploads to your attachment filesystem alongside attachments from other platforms. Handlers read them via `$message->attachments()`, and agents receive them as prompt attachments. Because your queue worker writes each file while your web server serves it back to the browser, configure object storage such as S3 when they run on separate servers.

The server enforces your attachment limits as well, rejecting invalid uploads with a `422` response. `validationErrors` lists per-file errors under `files.0`, `files.1`, and so on, and whole-upload errors such as exceeding the file count under `files`. Because only regular messages may carry files, attaching files to an approval response or slash command fails validation with a `422` response too.

The browser submits messages with files as multipart requests. PHP drops files larger than `upload_max_filesize`, while PHP `post_max_size` and your web server body limit, such as Nginx `client_max_body_size`, reject oversized requests with `413`. Make sure those server limits are at least as large as the maximum file and message size you allow.

<a name="approving-tools-in-the-browser"></a>
### Approving Tools in the Browser

When an agent pauses for tool approval, its message status becomes `awaiting_approval` and `message.approvals` lists every waiting tool call. Render the pending approvals on that message and wire **Approve** and **Reject** buttons to `approve` and `reject`:

::: code-group

```tsx [React]
<Chat chat={chat}>
    {({ messages, can, approve, reject, streaming }) =>
        messages.map((message) => (
            <article key={message.key}>
                <p>{message.content}</p>

                {can.approve &&
                    message.approvals.map((approval) => (
                        <div key={approval.id}>
                            <p>{approval.tool}</p>
                            {approval.reason && <p>{approval.reason}</p>}

                            <button disabled={streaming} onClick={() => approve(approval.id)}>
                                Approve
                            </button>

                            <button disabled={streaming} onClick={() => reject(approval.id)}>
                                Reject
                            </button>
                        </div>
                    ))}
            </article>
        ))
    }
</Chat>
```

```vue [Vue]
<Chat :chat v-slot="{ messages, can, approve, reject, streaming }">
    <article v-for="message in messages" :key="message.key">
        <p>{{ message.content }}</p>

        <template v-if="can.approve">
            <div v-for="approval in message.approvals" :key="approval.id">
                <p>{{ approval.tool }}</p>
                <p v-if="approval.reason">{{ approval.reason }}</p>

                <button :disabled="streaming" @click="approve(approval.id)">Approve</button>
                <button :disabled="streaming" @click="reject(approval.id)">Reject</button>
            </div>
        </template>
    </article>
</Chat>
```
:::

Because handler bots never pause for tool approval, `can.approve` is `false` for handler bots.

The chat `pendingApprovals` value also exposes the approvals on the newest awaiting message, so you can render an approval prompt outside the transcript, such as above the message form.

When a turn pauses on multiple tool calls at once, `approve` and `reject` collect each decision in `decisions` keyed by approval ID and send all decisions together once every tool call has an answer. Use `decisions` to show which items the user has already answered:

::: code-group

```tsx [React]
{decisions[approval.id] && <p>Waiting for the other approvals...</p>}
```

```vue [Vue]
<p v-if="decisions[approval.id]">Waiting for the other approvals...</p>
```
:::

To submit every decision in a single call, pass a map of approval IDs to `respond`:

```ts
await respond({
    "call-1": { action: "approve" },
    "call-2": { action: "reject" },
});
```

AiDialog dispatches `WebApprovalRequested` when a web turn pauses for approval and `WebApprovalResolved` when the browser submits its decisions. Both events expose `thread` and `approvals`, and `WebApprovalResolved` provides `decisionFor` to inspect the decision for a specific approval.

<a name="reacting-to-the-chat"></a>
### Reacting to the Chat

The `onToolResult` callback on `Chat` fires as soon as a tool call returns its result. When an agent tool modifies application data, use `onToolResult` to refresh the affected Inertia props:

::: code-group

```tsx [React]
<Chat chat={chat} onToolResult={() => router.reload({ only: ["todos"] })}>
```

```vue [Vue]
<Chat :chat :on-tool-result="() => router.reload({ only: ['todos'] })">
```
:::

The callback receives the tool call part with `toolName`, `input`, `output`, `errorText`, and `state`, which is `complete`, `error`, or `denied`. For tools that require approval, `onToolResult` runs after the user resolves the approval.

The `onFinish` callback receives the bot message at the end of each turn. Because pausing for approval also ends the current turn, `message.status` may be `awaiting_approval`:

::: code-group

```tsx [React]
<Chat chat={chat} onFinish={(message) => console.log(message.content)}>
```

```vue [Vue]
<Chat :chat :on-finish="(message) => console.log(message.content)">
```
:::

Both callbacks also fire for turns sent from another tab or device once the chat reads them, such as after calling `sync`. If a tab reconnects after those events were pruned, the chat catches up from the stored transcript without invoking either callback.

For lower-level integrations, `onEvent` receives every raw AG-UI event as it streams in.

<a name="handling-errors"></a>
### Handling Errors

When a request fails, the user message stays on screen and `error` holds the error message. Call `retry` to resend the failed request or `clearError` to dismiss it. Because handler bots do not replay failed turns, check `can.retry` before rendering a retry button:

::: code-group

```tsx [React]
<Chat chat={chat}>
    {({ messages, composer, error, can, retry, clearError }) => (
        <>
            {error && (
                <div>
                    <p>{error}</p>

                    {can.retry && <button onClick={() => retry()}>Retry</button>}

                    <button onClick={() => clearError()}>Dismiss</button>
                </div>
            )}
        </>
    )}
</Chat>
```

```vue [Vue]
<Chat :chat v-slot="{ messages, composer, error, can, retry, clearError }">
    <div v-if="error">
        <p>{{ error }}</p>

        <button v-if="can.retry" @click="retry()">Retry</button>

        <button @click="clearError()">Dismiss</button>
    </div>
</Chat>
```
:::

Alongside `error`, `errorCode` provides a machine-readable code such as `approval_mismatch` when a user answers an approval that is no longer pending. When the server rejects a request with `422`, such as an upload exceeding your attachment limits, `validationErrors` holds the errors keyed by field name. Calling `clearError` resets all three values.

To run side effects whenever a request fails, pass an `onError` callback to `Chat`:

::: code-group

```tsx [React]
<Chat chat={chat} onError={(error) => console.error(error)}>
```

```vue [Vue]
<Chat :chat :on-error="(error) => console.error(error)">
```
:::

<a name="identifying-web-users"></a>
### Identifying Web Users

By default, AiDialog associates each web chat with the user signed into your application `identity` attribute, where Cake Authentication puts the user. To scope a web chat to something other than your user entity, register a closure with `resolveUsersUsing`. The closure receives the incoming `ServerRequest` and the web connection name:

```php
use Cake\Http\ServerRequest;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

AiDialog::container()->get(BotRegistrar::class)->resolveUsersUsing(
    function (ServerRequest $request, string $connection): ?object {
        return $request->getAttribute('identity')?->currentTeamMember;
    }
);
```

Your resolver must return an entity or an object with an `id` property, and it should return only a participant the current request is authorized to chat as. Once a resolver is registered, AiDialog ignores the default identity lookup, so read the user from whichever source you need inside the closure.

Your resolver also runs during terminal chat with `--user`. In that case, AiDialog passes the terminal connection name and a synthetic request.

On the `web` connection, every bot event `user` method returns a `Crustum\AiDialog\User` built from the resolved model key and `name` attribute. To customize those fields, define `toAiDialogUser` on your entity:

```php
use Crustum\AiDialog\User as AiDialogUser;

/**
 * Get the AiDialog representation of the user.
 */
public function toAiDialogUser(): AiDialogUser
{
    return new AiDialogUser(
        id: (string)$this->id,
        name: $this->name,
        username: $this->email,
    );
}
```

<a name="allowing-guests"></a>
### Allowing Guests

By default, AiDialog blocks web chat requests from visitors who are not signed in. To allow guests on the `web` connection, set `guests` to `true` in `config/ai_dialog.php` or set `AI_DIALOG_WEB_GUESTS=true` in `.env`:

```php
'guests' => true,
```

Because guest chats run your agent for any visitor, AiDialog automatically applies the send limiter at 10 turns per minute per session and 30 turns per minute per IP address. You can tighten those limits in `send_limits` or lower `concurrent_turns` on the connection.

Remove authentication from your chat page route so guests can load the page. AiDialog scopes each guest threads to their session, and every bot event `user` method returns an anonymous user.

To allow guests for a single bot without opening the whole connection, call `allowGuests`. This takes precedence over the connection `guests` option:

```php
$registrar->agent('sales', SalesAgent::class)
    ->connection('web')
    ->allowGuests();
```

Pass `false` to block guests on a specific bot even when the connection allows them:

```php
$registrar->agent('billing', BillingAgent::class)
    ->connection('web')
    ->allowGuests(false);
```

Because each web connection registers separate routes and options, you can also define a dedicated `guest` connection with tighter limits, such as fewer concurrent turns, while signed-in users stay on `web`:

```php
'guest' => [
    'driver' => 'web',
    'middleware' => [],
    'guests' => true,
    'concurrent_turns' => 1,
],
```

Register your bot on both connections, and pass `connection: 'guest'` to `chat` on public pages:

```php
$registrar->agent('sales', SalesAgent::class)
    ->connection('web', 'guest');
```

```php
'chat' => AiDialog::container()->get(BotRegistrar::class)->chat('sales', connection: 'guest'),
```

<a name="building-your-own-chat"></a>
### Building Your Own Chat

The `Chat` component is the recommended way to render web chat. Under the hood, it wraps the `useChat` hook in React and composable in Vue, which expose the same chat state and actions without rendering markup. Call `useChat` directly when you want full control over your component structure, wiring up the composer and transcript scrolling yourself:

::: code-group

```tsx [React]
import { useChat, type ChatPayload } from "@laravel/converse-react";

export default function ChatPage({ chat }: { chat: ChatPayload }) {
    const { messages, send, status } = useChat(chat);

    // ...
}
```

```vue [Vue]
<script setup lang="ts">
import { useChat, type ChatPayload } from "@laravel/converse-vue";

const props = defineProps<{ chat: ChatPayload }>();

const { messages, send, status } = useChat(() => props.chat);
</script>
```
:::

In Vue, pass the chat payload as a getter so partial Inertia reloads and older message pages update the transcript reactively. To explore every option `useChat` accepts, check out the React and Vue package READMEs in `workspace/converse/packages/`.

<a name="custom-drivers"></a>
## Custom Drivers

To integrate another chat platform, extend a connection with a bare closure and implement the thin driver contract. `AiDialogManager::extend()` keys by connection name (proxied from `BotRegistrar`), so extending `discord` only works when the connection is also named `discord`. The base driver takes 8 constructor arguments for config, context, downloader, conversations, callbacks, writers, HTTP client, and registrar:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\AiDialogManager;
use App\Bot\Driver\DiscordDriver;

AiDialog::container()->get(AiDialogManager::class)->extend('discord', fn () => new DiscordDriver(...));
```

Then configure a connection using that driver in `config/ai_dialog.php`:

```php
Configure::write('AiDialog.connections.discord', [
    'driver' => 'discord',
    'bot_token' => env('DISCORD_BOT_TOKEN'),
]);
```

Extend `Crustum\AiDialog\Driver\Driver` and implement `events`, which turns an incoming webhook payload into bot events, and `sendMessage`. To accept webhooks, also implement `ReceivesWebhooks` and verify request authenticity in `verify`:

```php
<?php
declare(strict_types=1);

namespace App\Bot\Driver;

use Cake\Http\ServerRequest;
use Crustum\AiDialog\Contract\Driver\ReceivesWebhooks;
use Crustum\AiDialog\Driver\Driver;
use Crustum\AiInteraction\Card\Card;
use Crustum\AiInteraction\Markdown;
use Crustum\AiDialog\SentMessage;
use Crustum\AiDialog\Thread;

class DiscordDriver extends Driver implements ReceivesWebhooks
{
    /**
     * Determine if the incoming webhook is authentic.
     */
    public function verify(ServerRequest $request): bool
    {
        // ...
    }

    /**
     * Convert the webhook payload into bot events.
     */
    public function events(array $payload): iterable
    {
        // ...
    }

    /**
     * Send a message to the given thread.
     */
    public function sendMessage(Thread $thread, Card|Markdown|string $content): SentMessage
    {
        // ...
    }
}
```

The driver connection configuration is available on `$this->config`.

In `events`, yield one bot event per incoming message. Use `$this->newThread()` or `registrar->newThread()` collaborators to build the thread (do not call `new Thread()` with two args directly). Attach the platform message id with `withId` and event id with `withEventId` so AiDialog can deduplicate repeated webhooks, and pass `isSelf: true` on `User` for messages sent by the bot itself so AiDialog ignores them:

```php
use Cake\I18n\DateTime;
use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;

/**
 * Convert the webhook payload into bot events.
 */
public function events(array $payload): iterable
{
    $author = $payload['author'];

    yield Message::new(
        new Thread($this->connection(), $payload['channel_id']),
        $payload['content'],
        new User($author['id'], name: $author['username'], isSelf: $author['id'] === $this->config['bot_id']),
        new DateTime($payload['timestamp']),
    )->withId($payload['id'])->withEventId($payload['event_id']);
}
```

Implement the corresponding interfaces in `Crustum\AiDialog\Contract\Driver` for every feature your platform supports. Each interface enables its matching capability, such as `SupportsEdit` enabling `Capability::EditMessage`. Two additional interfaces customize webhook and agent behavior:

- `SupportsCreateInlineResponses`: Return an immediate HTTP response from `createInlineResponse` for webhooks that require one, such as a platform verification challenge.
- `SuppliesAgentHistory`: Tell AiDialog that agents already receive their message history elsewhere, such as from stored conversations, so AiDialog does not register the `ListMessages` tool.

The web driver implements `SuppliesAgentHistory` and `TreatsDirectMessagesAsMentions` and returns `[]` from `events()` because web turns arrive through the HTTP layer, not webhooks.

You may also implement `ProvidesSetup` so `bin/cake ai-dialog setup` can configure your platform interactively. Its `setup` method receives a `Crustum\AiDialog\Service\Setup` helper and can use `crustum/prompts` to collect credentials:

```php
use Crustum\AiDialog\Service\Setup;

use function Crustum\Prompts\password;

/**
 * Connect the platform to the bot.
 */
public function setup(Setup $setup): void
{
    $token = password('Bot token', required: true);

    $setup->writeEnvironment([
        'bot_token' => $token,
        'webhook_secret' => $setup->webhookSecret(),
    ]);

    // Register $setup->webhookUrl() with the platform using $token...
}
```

`$setup->webhookUrl()` prompts for your application public URL and returns the bot webhook URL. `$setup->webhookSecret()` returns the configured secret or generates a new random one. `$setup->writeEnvironment()` writes each changed value to `.env` using the connection and key name, such as `DISCORD_BOT_TOKEN`, and updates the runtime configuration array, though the current driver instance keeps its original `$this->config`.

<a name="pruning-threads"></a>
## Pruning Threads

Prune idle threads and ended run events with the prune command, events first then threads:

```shell
bin/cake ai-dialog prune
```

`ThreadEvents` prunes rows whose run ended before the cutoff. `Threads` prunes rows with `subscribed_at IS NULL`, `created` at or before the cutoff, and no messages or runs created after the cutoff, including staged files. Retention defaults to 60 days (`AiDialog.storage.retention` from the shipped config); a missing key means 1 day via `max(1, (int)Configure::read(...))`.

<a name="testing"></a>
## Testing

In your test suite, you do not want bots hitting real Slack or Telegram APIs. Call `BotRegistrar::fake()` to capture outgoing messages in memory, dispatch an incoming event with `incoming()`, and assert against the fake.

Because AiDialog persists incoming messages to your database and runs turns on your queue, use fixtures and the `inline` dispatch mode in your tests:

::: code-group

```php [Pest]
<?php
declare(strict_types=1);

use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;

test('the bot replies to a mention', function (): void {
    $fake = AiDialog::container()->get(BotRegistrar::class)->fake();

    $fake->incoming('deploy', Message::new(
        new Thread('slack', 'C0123456789'),
        'Hello @deploy',
        new User('U0000001', name: 'Jane'),
        new DateTimeImmutable(),
    )->withMention());

    $fake->assertSent('Hello, Jane!');
});
```

```php [PHPUnit]
<?php
declare(strict_types=1);

namespace App\Test\TestCase\Bot;

use Cake\I18n\DateTime;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;
use Crustum\AiDialog\Test\TestCase\AiDialogTestCase;

class DeployBotTest extends AiDialogTestCase
{
    /**
     * Test the bot replies to a mention.
     *
     * @return void
     */
    public function test_the_bot_replies_to_a_mention(): void
    {
        $fake = AiDialog::container()->get(BotRegistrar::class)->fake();

        $fake->incoming('deploy', Message::new(
            new Thread('slack', 'C0123456789'),
            'Hello @deploy',
            new User('U0000001', name: 'Jane'),
            new DateTime(),
        )->withMention());

        $fake->assertSent('Hello, Jane!');
    }
}
```

:::

The bot must already be registered on the event connection. String assertions match any recorded message containing the given text, cards match against their fallback text, attachments match against their caption or filename when there is no caption, and ephemeral messages are recorded as sent messages. The fake provides these assertions:

```php
use Crustum\AiDialog\Enum\Emoji;

// Assert a message was sent...
$fake->assertSent('Hello, Jane!');
$fake->assertSentCount(1);
$fake->assertNothingSent();

// Assert a message was edited or deleted...
$fake->assertEdited('approved');
$fake->assertDeleted();

// Assert a reaction was added or removed...
$fake->assertReactionAdded(Emoji::Eyes);
$fake->assertReactionRemoved(Emoji::Eyes);

// Assert an attachment or a direct message was sent...
$fake->assertAttachmentSent();
$fake->assertDirectMessageSent('slack', 'U0000001');

// Assert a typing indicator status was shown...
$fake->assertStatus('Searching the docs...');

// Assert a tool approval was requested or resolved...
$fake->assertApprovalRequested();
$fake->assertApprovalRequested('SendMessage');
$fake->assertApprovalResolved(approved: true);
```

Most assertions also have negated counterparts, including `assertNotSent`, `assertNotEdited`, `assertNotDeleted(?messageId)`, `assertReactionNotAdded`, `assertAttachmentNotSent(closure)`, and `assertNoApprovalRequested()`. There is also `assertReactionNotRemoved`, `assertNoApprovalResolved`.

For finer assertions, pass a closure to `assertSent`, `assertNotSent`, `assertEdited`, `assertNotEdited`, `assertAttachmentSent`, `assertAttachmentNotSent`, or `assertDirectMessageSent`. The closure receives the message content, which may be a string, `Markdown`, or `Card`, along with the target `Thread`:

```php
use Crustum\AiInteraction\Card\Card;
use Crustum\AiDialog\Thread;

$fake->assertSent(function (mixed $content, Thread $thread): bool {
    return $content instanceof Card && $thread->channel()->id() === 'C0123456789';
});
```

To test an agent bot without calling your AI provider, fake the agent before sending the event:

::: code-group

```php [Pest]
use App\Ai\Agents\SupportAgent;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;

test('the agent replies without calling the provider', function (): void {
    SupportAgent::fake(['Hello, Jane!']);

    $fake = AiDialog::container()->get(BotRegistrar::class)->fake();

    $fake->incoming('support', Message::new(
        new Thread('slack', 'C0123456789'),
        'Hello @support',
        new User('U0000001', name: 'Jane'),
        new DateTimeImmutable(),
    )->withMention());

    $fake->assertSent('Hello, Jane!');
});
```

```php [PHPUnit]
use App\Ai\Agents\SupportAgent;
use Cake\I18n\DateTime;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotEvent\Message;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;

public function test_the_agent_replies_without_calling_the_provider(): void
{
    SupportAgent::fake(['Hello, Jane!']);

    $fake = AiDialog::container()->get(BotRegistrar::class)->fake();

    $fake->incoming('support', Message::new(
        new Thread('slack', 'C0123456789'),
        'Hello @support',
        new User('U0000001', name: 'Jane'),
        new DateTime(),
    )->withMention());

    $fake->assertSent('Hello, Jane!');
}
```

:::

To test a button click, send an `Action` event to a bot whose handler implements `HandlesActions`:

```php
use Crustum\AiDialog\BotEvent\Action;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Thread;
use Crustum\AiDialog\User;

$fake = AiDialog::container()->get(BotRegistrar::class)->fake();

$fake->incoming('support', new Action(
    new Thread('slack', 'C0123456789'),
    'approve-refund',
    new User('U0000001', name: 'Jane'),
    value: '1042',
    messageId: '1712345678.000100',
));

$fake->assertEdited('approved');
```

When an agent tools look up users or download attachments, seed the fake with `withUsers` and `withAttachmentContents`. `withUsers` and `withChannels` also supply the `@user` and `#channel` destinations resolved by scheduled turns:

```php
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;
use Crustum\AiDialog\Channel;
use Crustum\AiDialog\User;

$fake = AiDialog::container()->get(BotRegistrar::class)->fake()
    ->withUsers(new User('U0000001', name: 'Jane', username: 'jane'))
    ->withChannels(new Channel('C0123456789', '#support'))
    ->withAttachmentContents('F0000001', 'Invoice contents');
```

<a name="testing-web-chats"></a>
### Testing Web Chats

Because a web chat receives messages over HTTP, test it by posting to the bot `web` route as an authenticated user and reading the resulting messages from `chat`. The snippets below use host-app helpers (`actingAs`, `makeUser`, `postJson`); the plugin itself provides `AiDialogFake::fake()/incoming()/assert*`, fixtures, and `inline` dispatch via `AiDialogTestCase`, not HTTP or auth helpers:

::: code-group

```php [Pest]
use App\Ai\Agents\Assistant;
use App\Model\Entity\User;

test('the assistant answers in the web chat', function (): void {
    Assistant::fake(['Hello, Jane!']);

    $this->actingAs($this->makeUser());

    $this->postJson('/ai-dialog/web/assistant/web', [
        'messages' => [['id' => 'message-1', 'role' => 'user', 'content' => 'Hello']],
    ])->assertAccepted();

    $messages = collection(AiDialog::container()->get(BotRegistrar::class)->chat('assistant')->toArray()['messages']);

    expect($messages->firstWhere('role', 'assistant')['content'])->toBe('Hello, Jane!');
});
```

```php [PHPUnit]
use App\Ai\Agents\Assistant;
use Crustum\AiDialog\AiDialog;
use Crustum\AiDialog\BotRegistrar;

public function test_the_assistant_answers_in_the_web_chat(): void
{
    Assistant::fake(['Hello, Jane!']);

    $this->actingAs($this->makeUser());

    $this->postJson('/ai-dialog/web/assistant/web', [
        'messages' => [['id' => 'message-1', 'role' => 'user', 'content' => 'Hello']],
    ])->assertAccepted();

    $messages = collection(AiDialog::container()->get(BotRegistrar::class)->chat('assistant')->toArray()['messages']);

    $this->assertSame('Hello, Jane!', $messages->firstWhere('role', 'assistant')['content']);
}
```

:::

With the `inline` dispatch mode, the turn finishes before the HTTP request returns.
