# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Database

The backend needs MariaDB 10.7 or newer (the schema uses the native `uuid` type, so MySQL won't work). On first start it creates its tables and the `admin` user in `DB_DATABASE`.

**Bundled (default):** keep `COMPOSE_PROFILES=local-db` in `.env`. Compose starts the `db` container and creates `DB_USER` / `DB_DATABASE` in it.

**External:** remove `COMPOSE_PROFILES` (or leave it empty) so the `db` container isn't started, then set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_DATABASE`. Set `DB_SSL="true"` if the server requires TLS. Create the database and user beforehand:

```sql
CREATE DATABASE app_db;
CREATE USER 'app_user'@'<host>' IDENTIFIED BY '...';
GRANT ALL PRIVILEGES ON app_db.* TO 'app_user'@'<host>';
```

`<host>` is where the backend's connection comes from:
- **DB on the same machine** (`DB_HOST=host.docker.internal`): the backend container's Docker subnet, e.g. `172.%`. The DB must listen on more than localhost (`bind-address`) and the firewall must allow port 3306 from the Docker subnets.
- **DB on another machine:** the Docker host's IP.

## API

Base URL: `http://localhost:3000`. All bodies are JSON.

### Authentication
- **Access token:** routes marked 🔒 need the `Authorization: Bearer <access_token>` header. You get the access token from `/auth/login` or `/auth/me`.
- **Refresh token:** stored in the httpOnly `refresh_token` cookie, so send requests with credentials.
- **Errors** return `{ message }`. Status codes: `401` missing or invalid token, `403` wrong role, `404` not found, `500` validation or server errors.

### Validation rules
- **username:** lowercase letters and digits; it must start with a letter; `.` or `-` may only appear between letters or digits (`/^[a-z](?:[.-]?[a-z0-9])*$/`).
- **domain:** at least two dot-separated labels, no spaces or `@`.
- **email:** a valid `username@domain`. Input is lowercased before checking.

### Auth — `/auth`
| Method | Path | Auth | Params / Body | Response |
|---|---|---|---|---|
| POST | `/auth/login` | – | body: `username`, `password` | `{ user, access_token }` and sets the `refresh_token` cookie |
| POST | `/auth/me` | cookie | `refresh_token` cookie | `{ user, access_token }` and rotates the cookie |
| POST | `/auth/logout` | cookie | `refresh_token` cookie | `{ message }` and clears the cookie |
| GET | `/auth/registration/:token` | – | param: `token` | `200` if the registration is valid, otherwise `404` |
| POST | `/auth/registration/:token` | – | param: `token`; body: `username`, `password` (not blank, username must be unused) | `{ message }` |

### Mailboxes (user) — `/mailboxes` 🔒 role `user` — 🚧 WIP
> Work in progress: these routes and their request/response shapes may still change.

| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/mailboxes` | – | `UserMailbox[]` |
| POST | `/mailboxes/login` | body: `email` (valid email), `password` | checks the IMAP login, saves the mailbox, then `{ message }` |
| POST | `/mailboxes/logout` | body: `email` (valid email) | removes the mailbox, then `{ message }` |
| GET | `/mailboxes/all` | – | `Message[]`, the newest 50 inbox messages across all your mailboxes |
| GET | `/mailboxes/:mailboxid` | param: `mailboxid` | `Folder[]` |
| GET | `/mailboxes/:mailboxid/:folder/messages` | params: `mailboxid`, `folder` (folder path, e.g. `INBOX`) | `Message[]`, the newest 50 messages, newest first |
| GET | `/mailboxes/:mailboxid/:folder/messages/:message` | params: `mailboxid`, `folder`, `message` (message UID) | `MessageDetail`, and marks the message as seen |
| DELETE | `/mailboxes/:mailboxid/:folder/messages/:message` | params: `mailboxid`, `folder`, `message` (message UID) | deletes the message, then `MessageDetail` of the deleted message |

### Admin — users — `/admin/users` 🔒 role `admin`
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/admin/users` | – | `{ users }` |
| POST | `/admin/users` | body: `email` (valid email), `role?` (`user`/`admin`, default `user`) | sends a registration email, then `{ message }` |
| GET | `/admin/users/:id` | param: `id` (UUID) | `User` |
| PATCH | `/admin/users/:id` | param: `id` (UUID, not your own); body: `username` (unused), `role` (`user`/`admin`) | `{ user }` |
| DELETE | `/admin/users/:id` | param: `id` (UUID, not your own) | `200` with an empty body |

### Admin — mailboxes — `/admin/mailboxes` 🔒 role `admin`
| Method | Path | Params / Body | Response |
|---|---|---|---|
| GET | `/admin/mailboxes` | – | `{ mailboxes }` |
| POST | `/admin/mailboxes` | body: `username` (valid username), `password`, `domain` (valid domain) | `{ message }` |
| PUT | `/admin/mailboxes` | query: `email` (valid email); body: `password` | `{ message }` |
| DELETE | `/admin/mailboxes` | query: `email` (valid email) | `{ message }` |
| GET | `/admin/mailboxes/domains` | – | `{ domains }` |
| POST | `/admin/mailboxes/domains` | body: `domain` (valid domain) | `{ dkim }`, the DKIM record to add to DNS |

### `User` object
`{ id: UUID, username: string, role: "user" | "admin", created_at: Date }`

### `UserMailbox` object
`{ id: UUID, email: string }`

### `Folder` object
`{ path: string, name: string, specialUse?: string, parentPath: string, selectable: boolean, messages: number, unseen: number }`

### `Message` object
`{ uid: number, subject?: string, preview: string, from?: Address, to: Address[], date?: string | Date, seen: boolean, mailboxID: string }`

`preview` holds up to 150 characters of the message's plain text.

### `MessageDetail` object
`Message` plus `{ body: { text?: string, html: string | false }, cc: Address[], attachments: Attachment[] }`

### `Address` object
`{ name?: string, address?: string }`, the imapflow `MessageAddressObject`.

### `Attachment` object
`{ filename?: string, contentType: string, size: number }`
