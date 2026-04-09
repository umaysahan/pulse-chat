# react-websocket-chat

A production-grade real-time chat platform built to demonstrate clean WebSocket architecture, layered backend design, and a polished React frontend.

> **Stack:** React 18 · TypeScript · Vite · Node.js · Express · Socket.IO · MongoDB (Mongoose) · JWT · Zod · Pino · Redis (optional) · Docker

This is intentionally not a "tutorial" chat app. It's structured the way I'd build a real product: typed event contracts, layered services, validated boundaries, optimistic UI, presence tracking, read receipts, and horizontal-scaling hooks.

---

## Table of Contents

- [Highlights](#highlights)
- [Screens & Features](#screens--features)
- [Architecture](#architecture)
- [Backend Layering](#backend-layering)
- [Frontend Layering](#frontend-layering)
- [Event Model](#event-model)
- [Event Flow Walkthroughs](#event-flow-walkthroughs)
- [Reconnect Strategy](#reconnect-strategy)
- [Persistence Model](#persistence-model)
- [Security](#security)
- [Running Locally](#running-locally)
- [Docker Compose](#docker-compose)
- [Project Structure](#project-structure)
- [What Production Scale Would Need](#what-production-scale-would-need)
- [Future Improvements](#future-improvements)

---

## Highlights

- **Real authentication** — JWT + bcrypt, register/login, validated handshake on every Socket.IO connection.
- **Layered backend** — `routes → services → repositories → models`, with Zod validation at every boundary, custom `AppError` class, central error middleware, and structured Pino logging.
- **Typed event contract** — single source of truth for Socket.IO events, mirrored in client and server with full TypeScript types.
- **Optimistic UI with reconciliation** — every send appends a pending message, then swaps in the server-acked one (matched by `clientId`) when persistence completes.
- **Cursor-paginated history** — infinite scroll up loads older messages without breaking realtime tail.
- **Channels + Direct Messages** — public channels and private 1:1 DM rooms (auto-created on demand).
- **Presence** — per-room online list and global online users, broadcast as users connect/disconnect.
- **Typing indicators** — debounced client-side, tracked per-room on the server, broadcast to room members.
- **Read receipts + unread badges** — `ReadReceipt` model tracks last-read time per `(user, room)`; sidebar shows unread counts.
- **Reactions, edit, delete, reply-to** — full message lifecycle with live updates for everyone in the room.
- **@mentions** — extracted server-side, highlighted client-side.
- **Reconnect-aware** — exponential reconnect, REST refill on reconnect to fill any gap missed during the outage.
- **Light + dark themes** — persisted, with a custom-property design system.
- **Avatar generation** — deterministic gradient + initials, no third-party service.
- **Rate limiting** — global API limiter + stricter limiter on auth endpoints.
- **Horizontal-scaling ready** — Socket.IO Redis adapter wired in behind an env flag.
- **Dockerized** — `docker compose up` brings up MongoDB, Redis, server, and client.

---

## Screens & Features

| Area | What it does |
|---|---|
| **Auth screen** | Tabbed sign-in / register, validated forms, bcrypt-hashed passwords. |
| **Sidebar** | Channels and DMs in tabbed lists, last-message preview, relative time, unread badges, online dots, theme toggle, logout. |
| **Channel chat** | Header with online member stack, scrollable message list, hover-to-reveal actions. |
| **Direct messages** | 1:1 rooms keyed by user pair, auto-created from `Open DM` flow. |
| **Message item** | Grouped author display (consecutive messages collapse), inline edit, delete, reply, reaction picker, mention highlighting, edited indicator. |
| **Typing indicator** | Smooth 3-dot animation showing whoever is currently typing. |
| **Connection banner** | Shown only when not `connected` — keeps the UI calm. |
| **Optimistic UI** | Sent messages appear instantly with a `pending` opacity, then settle to `sent` once acked. |

---

## Architecture

The system is split into three concerns that never bleed into each other:

```
┌──────────────────────────────────────────────────────────────────┐
│                          Browser (React)                         │
│                                                                  │
│   ┌───────────────────┐     ┌──────────────────────────────┐     │
│   │  React components │ ←── │  hooks (useChat, useRooms)   │     │
│   └───────────────────┘     └──────────────┬───────────────┘     │
│                                            │                     │
│                ┌───────────────────────────┴──────────────┐      │
│                │                                          │      │
│         ┌──────┴──────┐                          ┌────────┴────┐ │
│         │  api.ts     │                          │  socket.ts  │ │
│         │ (typed REST)│                          │ (Socket.IO) │ │
│         └──────┬──────┘                          └────────┬────┘ │
└────────────────┼────────────────────────────────────────────┼────┘
                 │                                            │
                 │ HTTPS (JWT Bearer)             WebSocket (JWT handshake)
                 │                                            │
┌────────────────┴────────────────────────────────────────────┴────┐
│                       Node.js (Express)                          │
│                                                                  │
│   ┌────────────┐    ┌──────────────┐    ┌─────────────────┐      │
│   │  routes/   │ ──▶│  services/   │ ──▶│ repositories/   │      │
│   │ (REST)     │    │  (domain)    │    │  (Mongoose)     │      │
│   └────────────┘    └──────┬───────┘    └────────┬────────┘      │
│                            ▲                     │               │
│   ┌────────────┐           │                     │               │
│   │ realtime/  │ ──────────┘                     │               │
│   │(Socket.IO) │ ─── presence + typing trackers  │               │
│   └────────────┘                                 │               │
│                                                  ▼               │
│                                    ┌─────────────────────┐       │
│                                    │   MongoDB           │       │
│                                    │  Users, Rooms,      │       │
│                                    │  Messages, ReadRcpt │       │
│                                    └─────────────────────┘       │
│                                                                  │
│       ┌──────────────────────────────────────────┐               │
│       │  Cross-cutting: env, logger, errors,     │               │
│       │  jwt, validate, rateLimit, error handler │               │
│       └──────────────────────────────────────────┘               │
└──────────────────────────────────────────────────────────────────┘
```

The key architectural choice: **REST and realtime share the same services and repositories**. They are different transports, not different brains. A `message:send` over Socket.IO and a hypothetical `POST /api/messages` would call the exact same `messageService.send()`.

---

## Backend Layering

```
server/src/
├── config/         env (validated by Zod), db, logger (pino)
├── lib/            errors (AppError + factories), jwt, asyncHandler
├── middleware/     auth (Bearer JWT), validate (Zod), rateLimit, error handler
├── models/         Mongoose schemas: User, Room, Message, ReadReceipt
├── schemas/        Zod schemas — used by REST validators AND socket handlers
├── repositories/   Pure data access — never throws AppError, just returns docs
├── services/       Domain logic — throws AppError on invariants, no Express types
├── routes/         Thin controllers: validate → call service → return JSON
├── realtime/       Socket.IO bootstrap, handshake auth, handlers, trackers
├── types/          DTO + event contract (mirrored on client)
├── app.ts          Express factory: middleware order + routes
└── server.ts       HTTP + Socket.IO bootstrap, graceful shutdown
```

**The contract for each layer:**

| Layer | Knows about | Throws |
|---|---|---|
| `repositories` | Mongoose models, ObjectIds | nothing — returns `null` for "not found" |
| `services` | Repositories, business invariants, DTOs | `AppError` |
| `routes` | Express, services, validation | propagates errors via `asyncHandler` |
| `middleware` | Express, JWT, Zod | `AppError` (caught by error handler) |
| `realtime` | Services, schemas, presence/typing trackers | wraps everything in a `safe()` helper that emits `error` events |

This is the core reason the codebase stays understandable as it grows: **you never have to ask "where does this logic live"** — there's exactly one right answer.

---

## Frontend Layering

```
client/src/
├── types/          DTO + event contract (mirror of server)
├── lib/            avatar (gradient + initials), format, cx
├── services/       api.ts (typed fetch + Bearer), socket.ts (singleton + token-aware), storage
├── context/        AuthProvider, ThemeProvider, SocketProvider
├── reducers/       chatReducer — explicit transitions for every chat mutation
├── hooks/          useRooms, useChat (the workhorse)
└── components/
    ├── auth/       AuthScreen
    ├── layout/     Sidebar, ConnectionBanner
    ├── chat/       ChatRoom, MessageList, MessageItem, MessageInput, TypingIndicator
    └── common/     Avatar
```

**Three contexts, by design:**

- `AuthProvider` owns the JWT and the current user; persists to localStorage; revalidates token on mount via `/api/auth/me`.
- `ThemeProvider` owns the dark/light toggle, persisted, with `prefers-color-scheme` fallback.
- `SocketProvider` lazily creates the singleton Socket.IO client when there's a token, tracks `idle | connecting | connected | reconnecting | disconnected`, and exposes the global online-users set.

**`useChat(roomId)` is where the magic lives.** It uses a reducer (`chatReducer`) to make every state transition explicit:

```
load:start → load:success → message:incoming → message:ack
                          ↘ loadMore:success
                          ↘ message:updated / deleted
                          ↘ reactions:updated / typing:set / presence:set
```

Optimistic sends are tracked by `clientId`; the reducer's `message:ack` case finds the matching pending message and swaps it in place — the user sees zero flicker.

---

## Event Model

All Socket.IO events live in `server/src/types/events.ts` and are mirrored in `client/src/types/events.ts`.

### Client → Server

| Event | Payload | Purpose |
|---|---|---|
| `room:join` | `{ roomId }` | Join a room channel |
| `room:leave` | `{ roomId }` | Leave a room channel |
| `message:send` | `{ roomId, body, clientId, replyTo? }` | Send a chat message |
| `message:edit` | `{ messageId, body }` | Edit own message |
| `message:delete` | `{ messageId }` | Soft-delete own message |
| `reaction:toggle` | `{ messageId, emoji }` | Add/remove reaction |
| `typing:start` | `{ roomId }` | Started typing |
| `typing:stop` | `{ roomId }` | Stopped typing |
| `read:mark` | `{ roomId }` | Mark room as read up to "now" |

### Server → Client

| Event | Payload | Purpose |
|---|---|---|
| `message:new` | `MessageDTO` | New message in a joined room |
| `message:ack` | `{ clientId, message }` | Confirms an optimistic send |
| `message:updated` | `MessageDTO` | A message was edited |
| `message:deleted` | `{ messageId, roomId }` | A message was deleted |
| `reaction:updated` | `{ messageId, roomId, reactions }` | Reaction list changed |
| `typing:update` | `{ roomId, users[] }` | Currently-typing users |
| `presence:update` | `{ roomId, users[] }` | Members currently in this room |
| `presence:global` | `{ onlineUserIds[] }` | Global online users |
| `read:update` | `{ roomId, userId, lastReadAt }` | Someone marked a room as read |
| `error` | `{ code, message }` | Server-side error |

Every payload is validated by a Zod schema at the very edge of the realtime layer — invalid payloads never reach service code.

---

## Event Flow Walkthroughs

### Sending a message

```
[User types & hits Enter]
        │
        ▼
useChat.sendMessage(body, replyTo)
        │
        ├─► dispatch({ type: "message:optimistic" })       ← appears instantly, status="pending"
        │
        └─► socket.emit("message:send", { roomId, body, clientId, replyTo })
                 │
                 ▼
        realtime/socket.ts → safe(...)
                 │
                 ├─► MessageSendPayload.parse(...)         ← Zod boundary validation
                 ├─► messageService.send(...)              ← business logic
                 │       │
                 │       ├─► messageRepo.create(...)       ← persist
                 │       └─► roomRepo.updateLastMessage()  ← denorm preview + lastMessageAt
                 │
                 ├─► socket.emit("message:ack", { clientId, message })   → sender only
                 └─► socket.to(roomId).emit("message:new", message)      → everyone else
                 │
                 ▼
        client useChat reducer:
          - "message:ack"      → swap pending → sent (matched by clientId)
          - "message:incoming" → append (deduped by _id)
```

### Reacting to a message

```
client → reaction:toggle { messageId, "👍" }
   ↓
ReactionTogglePayload.parse()
   ↓
messageService.toggleReaction(messageId, userId, username, "👍")
   ├─► loads message
   ├─► toggles user's reaction in the array
   └─► saves
   ↓
io.to(roomId).emit("reaction:updated", { messageId, roomId, reactions })
   ↓
all clients in the room → reducer "reactions:updated" → re-render
```

### Joining a room

```
client → room:join { roomId }
   ↓
roomService.getById(roomId, userId)   ← also enforces DM membership
   ↓
socket.join(roomId) (Socket.IO room)
   ↓
presence.joinRoom(socket.id, roomId, userId, username)
   ↓
io.to(roomId).emit("presence:update", { roomId, users })   ← everyone in room sees updated member list
```

### Reconnect refill

```
[wifi blip]
   ↓
socket reconnects (transport reopens, JWT handshake re-validated)
   ↓
SocketProvider sets status = "connected"
   ↓
useChat effect on status === "connected":
   ├─► socket.emit("room:join", { roomId })           ← rejoin Socket.IO room channel
   └─► api.getMessages(roomId, { limit: 50 })         ← REST refill any messages missed during outage
```

---

## Reconnect Strategy

Socket.IO's built-in reconnection is configured for resilience:

```ts
io(SOCKET_URL, {
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5000,
  timeout: 10_000,
  transports: ["websocket", "polling"],
  auth: (cb) => cb({ token: getToken() ?? "" }),
});
```

On top of that, the client tracks five connection states: `idle | connecting | connected | reconnecting | disconnected`. The `<ConnectionBanner />` reflects this in real time and hides itself when everything is fine, to keep the UI calm.

When a reconnect succeeds **and** the user is currently inside a room, `useChat` does two things:

1. Re-emits `room:join` so the server-side Socket.IO room subscription is restored.
2. Re-fetches the latest 50 messages over REST to fill any gap that may have happened during the outage.

This combination — **WebSocket for live, REST for backfill** — is the same pattern used by Slack, Linear, and most production realtime apps.

---

## Persistence Model

| Collection | Indexed by | Notes |
|---|---|---|
| `users` | `username` (unique) | bcrypt-hashed password (`select: false`) |
| `rooms` | `name` (unique partial — channels only), `members` | Type discriminator: `channel \| dm`. `lastMessageAt` denormalized for sidebar sort. |
| `messages` | `(roomId, createdAt, _id)` compound | Soft delete via `deletedAt`. Reactions inlined. `replyTo` self-reference. |
| `readreceipts` | `(userId, roomId)` unique | One row per user per room. |

**Cursor pagination** uses `(createdAt, _id)` as the cursor — `_id` breaks ties when two messages have the same millisecond timestamp. The repository fetches `limit + 1` to detect "has more" without an extra count query.

**`lastMessageAt` denormalization** means the room list never has to do a per-room aggregation; it's a single indexed sort.

---

## Security

- **JWT auth** with HS256, signed with a >= 16-char secret enforced at boot by Zod.
- **bcrypt** password hashing with configurable rounds (default 10).
- **Handshake auth on every socket** — `io.use(...)` rejects connections without a valid token.
- **Authorization checks** in `roomService` — DMs reject non-members at both REST and realtime layers.
- **Author-only** edits and deletes enforced in `messageService`.
- **Zod validation** at every input boundary — REST bodies/query, socket payloads, env variables.
- **Rate limiting** — 120 req/min per IP on `/api`, 10 req/min on `/api/auth/*` to slow credential stuffing.
- **CORS** locked down to a configurable allow-list.
- **Strict input limits** — body length, max message length, max payload size on Express.
- **`x-powered-by` disabled**, `helmet` ready to add.
- **Soft delete** for messages — never destroy data, set `deletedAt` and clear body.

---

## Running Locally

### Prerequisites

- Node.js 18+
- MongoDB 6+ running locally **or** a connection string to a remote instance
- (Optional) Redis if you want to test the horizontal-scaling adapter

### 1. Backend

```bash
cd server
# Windows cmd:        copy .env.example .env
# PowerShell:         Copy-Item .env.example .env
# bash / WSL / mac:   cp .env.example .env

# Then edit .env — at minimum set JWT_SECRET to something long.
npm install
npm run dev   # → http://localhost:4000
```

### 2. Frontend

```bash
cd client
# Same copy commands as above
npm install
npm run dev   # → http://localhost:5173
```

Open `http://localhost:5173`, register a couple of accounts in different browser windows, create a channel, send messages, react, edit, delete, open a DM, watch presence and typing indicators light up live.

---

## Docker Compose

The whole stack runs with one command:

```bash
docker compose up --build
```

This brings up:
- **mongo** (with healthcheck and persistent volume)
- **redis** (optional — set `REDIS_URL` in the `server` env to enable)
- **server** (built from `server/Dockerfile`)
- **client** (built from `client/Dockerfile`, served by nginx)

Then visit `http://localhost:5173`.

---

## Project Structure

```
react-websocket-chat/
├── README.md
├── docker-compose.yml
├── .gitignore
│
├── server/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── src/
│       ├── server.ts
│       ├── app.ts
│       ├── config/
│       │   ├── env.ts          ← Zod-validated env loader
│       │   ├── db.ts
│       │   └── logger.ts       ← pino + pino-pretty in dev
│       ├── lib/
│       │   ├── errors.ts       ← AppError + factories
│       │   ├── jwt.ts          ← sign / verify
│       │   └── asyncHandler.ts
│       ├── middleware/
│       │   ├── auth.ts         ← Bearer JWT
│       │   ├── validate.ts     ← Zod request validator
│       │   ├── rateLimit.ts
│       │   └── error.ts        ← centralized error handler
│       ├── models/
│       │   ├── User.ts
│       │   ├── Room.ts         ← channel | dm discriminator
│       │   ├── Message.ts      ← reactions, replyTo, edits, mentions
│       │   └── ReadReceipt.ts
│       ├── schemas/
│       │   └── index.ts        ← Zod schemas (REST + socket)
│       ├── repositories/
│       │   ├── userRepo.ts
│       │   ├── roomRepo.ts
│       │   ├── messageRepo.ts  ← cursor pagination
│       │   └── readReceiptRepo.ts
│       ├── services/
│       │   ├── authService.ts
│       │   ├── roomService.ts
│       │   ├── messageService.ts
│       │   └── presenceService.ts ← in-memory presence tracker
│       ├── routes/
│       │   ├── auth.ts
│       │   └── rooms.ts        ← list / create / dm / messages / read
│       ├── realtime/
│       │   ├── socket.ts       ← bootstrap + handshake auth + handlers
│       │   └── typingTracker.ts
│       └── types/
│           ├── dto.ts          ← wire shapes
│           └── events.ts       ← Socket.IO contract
│
└── client/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    ├── .env.example
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css           ← single-file design system, light + dark
        ├── vite-env.d.ts
        ├── types/{dto,events}.ts
        ├── lib/{avatar,format,cx}.ts
        ├── services/{api,socket,storage}.ts
        ├── context/{AuthContext,ThemeContext,SocketContext}.tsx
        ├── reducers/chatReducer.ts
        ├── hooks/{useRooms,useChat}.ts
        └── components/
            ├── auth/AuthScreen.tsx
            ├── layout/{Sidebar,ConnectionBanner}.tsx
            ├── chat/{ChatRoom,MessageList,MessageItem,MessageInput,TypingIndicator}.tsx
            └── common/Avatar.tsx
```

---

## What Production Scale Would Need

The MVP runs comfortably on a single Node process. To deploy this seriously you'd add:

1. **Horizontal scaling for Socket.IO** — flip the `REDIS_URL` env on; the `@socket.io/redis-adapter` is already wired in. Then add sticky sessions (or sharded WebSocket gateways) at the load balancer.
2. **Refresh tokens** — short-lived access JWT + long-lived refresh token, rotate on use.
3. **Persistence resilience** — message writes go through a queue (BullMQ / Kafka) so a Mongo blip doesn't drop chat history.
4. **Observability** — pino logs already structured; add OpenTelemetry traces, Prometheus metrics (`socket.io-prometheus`), and Sentry for client + server errors.
5. **CDN + caching** — Cloudfront for the static client bundle, ETags on REST.
6. **Search** — Mongo Atlas Search or Meilisearch index over messages.
7. **File uploads** — S3 presigned URLs for images and attachments.
8. **Push notifications** — Web Push API for offline mentions and DMs.
9. **End-to-end tests** — Playwright spinning two browser contexts to assert real-time delivery, presence, and reconnect refill.
10. **Schema package** — extract `types/{dto,events}.ts` into a shared workspace package so client and server cannot drift.
11. **CI/CD** — GitHub Actions: typecheck → lint → test → build images → deploy.
12. **Helm chart** — for Kubernetes deployment with autoscaling.

---

## Future Improvements

- Threads (deeper than reply-to)
- Voice / video via WebRTC + Socket.IO signaling
- Workspaces / multi-tenant rooms
- Scheduled messages
- Message search across history
- Custom emoji + GIF picker
- User profile pages with bio + status
- Mobile-responsive polish & PWA install
- ARIA live regions for new messages, focus management, full accessibility audit
- i18n (the codebase is already English-only at the strings layer — easy to extract)

---

## License

MIT
