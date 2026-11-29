# Database indexes

All indexes are created once at startup by `ensureAllIndexes()`
(`Ligma_backend/src/models/indexes.js`), before the server accepts
requests. Each model keeps its own index list (`ensure*Indexes` in
`src/models/*.model.js`); nothing creates indexes in a request path.

Verify with `node perf/explain-queries.mjs` (seeded database,
`explain("executionStats")`): every query below must use an `IXSCAN`.

| Collection | Index | Serves |
| --- | --- | --- |
| users | `{ email: 1 }` unique | login, register, invitations by email |
| users | `{ emailVerificationTokenHash: 1 }` | verify-email link |
| users | `{ passwordResetTokenHash: 1 }` sparse | reset-password link |
| sessions | `{ tokenHash: 1 }` unique | refresh / logout |
| sessions | `{ userId: 1, revokedAt: 1 }` | logout-all, reuse detection |
| sessions | `{ expiresAt: 1 }` TTL | automatic cleanup |
| workspaces | `{ ownerId: 1, createdAt: -1 }` | workspaces I own |
| workspaceMembers | `{ workspaceId: 1, userId: 1 }` unique | access checks, member list |
| workspaceMembers | `{ userId: 1 }` | my workspaces (memberships of a user) |
| canvasNodes | `{ workspaceId: 1, createdAt: -1 }` | canvas load |
| canvasNodes | `{ workspaceId: 1, type: 1 }` | per-type lookups |
| tasks | `{ workspaceId: 1, order: 1, priority: -1, createdAt: 1, _id: 1 }` | task board list and its pagination cursor |
| tasks | `{ workspaceId: 1, status: 1, createdAt: -1 }` | board filtered by status |
| tasks | `{ workspaceId: 1, nodeId: 1 }` | task of a canvas node (classification, node delete) |
| tasks | `{ workspaceId: 1, parentTaskId: 1 }` | subtask cascade delete |
| tasks | `{ workspaceId: 1, assigneeId: 1 }` | unassign a removed member |
| eventLogs | `{ workspaceId: 1, createdAt: -1 }` | event log by time |
| eventLogs | `{ workspaceId: 1, createdAt: -1, _id: -1 }` | history and replay cursor pagination (both directions) |
| eventLogs | `{ workspaceId: 1, eventType: 1, createdAt: -1 }` | events of one type |
| eventLogs | `{ workspaceId: 1, nodeId: 1, createdAt: -1 }` | events of one node |
| eventLogs | `{ workspaceId: 1, taskId: 1, createdAt: -1 }` | events of one task |
| invitations | `{ tokenHash: 1 }` unique | invitation link |
| invitations | `{ workspaceId: 1, email: 1, status: 1 }` | duplicate-invite check |
| invitations | `{ workspaceId: 1, createdAt: -1 }` | workspace invitation list |
| invitations | `{ email: 1, status: 1, createdAt: -1 }` | invitation inbox |
| invitations | `{ status: 1, expiresAt: 1 }` | expire-pending sweep |
| channels | `{ workspaceId: 1, name: 1 }` unique | channel list, default channels |
| channels | `{ workspaceId: 1, visibility: 1, createdAt: 1 }` | visible channels |
| messages | `{ channelId: 1, createdAt: 1 }` | channel history |
| messages | `{ workspaceId: 1, createdAt: -1 }` | workspace delete / recent messages |
| messages | `{ channelId: 1, senderId: 1, createdAt: -1 }` | own messages in a channel |
| eventSnapshots | `{ workspaceId: 1, eventCount: -1 }` unique | nearest replay snapshot at or before an event |
| zones | `{ workspaceId: 1, createdAt: 1 }` | zone list |
| zones | `{ workspaceId: 1, updatedAt: -1 }` | recently changed zones |

Dropped (replaced by the compound task indexes above; low selectivity and
maintained on every write): `tasks.workspaceId_1`, `nodeId_1`,
`parentTaskId_1`, `assigneeId_1`, `status_1`, `priority_1`, `createdAt_-1`.
`ensureAllIndexes()` drops them on first start after deploy.
