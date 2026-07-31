# OpenReview

OpenReview is the GitHub App webhook and `@openreview` entrypoint for Impel's
managed, on-demand pull-request reviewer. It verifies GitHub deliveries and
requester permission, then dispatches validated PR metadata to the Impel
control plane over Production Vercel OIDC.

```mermaid
flowchart LR
  GH["GitHub @openreview"] --> OR["OpenReview on Vercel"]
  OR -->|"Production Vercel OIDC"| CP["Impel next control plane"]
  CP -->|"short-lived capabilities"| EVE["openreview-reviewer on Vercel"]
  EVE --> GW["Impel Gateway"]
  EVE --> GH
```

OpenReview does not invoke a provider model, manage a sandbox, edit files, push
branches, or act on reactions. The managed reviewer publishes validated inline
comments and one concise summary for TypeScript/JavaScript, Go, and Python
pull requests.

## Configuration

Configure these server-side Vercel variables:

| Variable                     | Purpose                                                    |
| ---------------------------- | ---------------------------------------------------------- |
| `GITHUB_APP_ID`              | OpenReview GitHub App id                                   |
| `GITHUB_APP_INSTALLATION_ID` | Installed App instance used to verify and receive webhooks |
| `GITHUB_APP_PRIVATE_KEY`     | GitHub App private key                                     |
| `GITHUB_APP_WEBHOOK_SECRET`  | GitHub webhook verification secret                         |
| `REDIS_URL`                  | Durable Chat SDK thread state                              |
| `IMPEL_CONTROL_PLANE_URL`    | Canonical `next` control-plane origin                      |

Enable Production Vercel OIDC for this project. Do not configure
`ANTHROPIC_API_KEY`, `IMPEL_GATEWAY_TOKEN`, an Impel PAT, or Vercel Sandbox
credentials here.

The control plane additionally needs the exact OpenReview Vercel owner/project
identity and repository allowlist in `IMPEL_OPENREVIEW_*`, and the runtime
capability allowlist must contain `org/impel/openreview-reviewer`.

## GitHub App

Keep the webhook URL at `https://<openreview-host>/api/webhooks`. Grant the App
Contents read, Pull requests write, Issues write, and Metadata read. A request
is accepted only when the person mentioning `@openreview` has `admin`,
`maintain`, or `write` access to that repository.

Register the same App installation as the Impel org's GitHub writer connector.
That lets the managed reviewer fetch the requested diff and publish under the
expected bot identity without distributing a GitHub token to OpenReview.

## Development

```bash
bun install
bun test lib/review-request.test.ts
bunx tsc --noEmit
```
