# WhatChanged API

The React client and the server both follow this file. If one of them needs to change, change this file first.

- All paths start with `/api`. Bodies and responses are JSON.
- Ids are strings. The client never looks inside them.
- Times are ISO 8601 strings in UTC, such as `"2026-10-14T13:40:00.000Z"`. The client shows them in the reader's own time zone. Times sent to the server must also end in `Z`.
- Text is trimmed before it is checked and saved, except passwords.

## Contents

1. [Signing in](#signing-in)
2. [Errors](#errors)
3. [Shapes](#shapes)
4. [Accounts](#accounts)
5. [Users](#users)
6. [Services](#services)
7. [Changes](#changes)
8. [Incidents](#incidents)
9. [Activity](#activity)
10. [Stats](#stats)
11. [Added while building the frontend](#added-while-building-the-frontend)

## Signing in

Registering or logging in sets a cookie that holds the sign-in token. The browser sends it back by itself.

- The cookie is `HttpOnly` (page scripts can't read it), `SameSite=Lax`, and `Secure` in production.
- The token is never in a response body. The client doesn't see it or store it.
- The token lasts 7 days. Signing out clears it from that browser, but the server keeps no list of tokens, so a copy made before that still works until it ends.
- Every endpoint needs the cookie except `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout` and `GET /api/health`, which only answers `{ "status": "ok" }`.

## Errors

Every error has the same shape:

```json
{ "error": { "code": "not_allowed", "message": "Only an owner of Room Search or an admin can edit it." } }
```

`message` is a plain sentence. The client shows it to the person as it is.

**Errors about a form field** also have `fields`. Each key is the name of a field in the request body, and each value is the message to show next to that field. List every field that has a problem, not only the first one.

```json
{
  "error": {
    "code": "invalid_input",
    "message": "Some details need fixing.",
    "fields": {
      "title": "Say what’s broken.",
      "startedAt": "That’s in the future."
    }
  }
}
```

| Status | Code | When |
|---|---|---|
| 400 | `invalid_input` | Something in the body is missing or wrong. Always has `fields`. |
| 401 | `not_signed_in` | No cookie, or it has expired. |
| 401 | `wrong_login` | Wrong email or password. Only from `POST /api/auth/login`. |
| 403 | `not_allowed` | Signed in, but not allowed to do this. |
| 404 | `not_found` | No such record, no such URL, or an id in the URL that isn't a valid id. |
| 409 | `email_taken` | Registering with an email that has an account. Has `fields.email`. |
| 409 | `name_taken` | Another service has this name. Has `fields.name`. |
| 409 | `service_in_use` | Deleting a service that is still needed. Has `reasons`. |
| 409 | `wrong_status` | The incident isn't at the right step for this. |
| 409 | `already_resolved` | The incident is resolved, so it can't be changed. |
| 429 | `too_many_attempts` | Too many failed sign-ins. Only from `POST /api/auth/login`. |
| 500 | `server_error` | Anything unexpected. Never show details of the failure. |

**Order of checks:** signed in (401), record exists (404), allowed (403), body is valid (400), state allows it (409).
There are two exceptions. In `POST /api/changes` the service comes from the body, so the body is checked (400) before permission (403). A body the server can't read is refused first of all, with 400 `invalid_input` and empty `fields`: "The request isn’t valid JSON." or, over 100 KB, "That’s too much to send at once."

## Shapes

These are used by several endpoints.

**Person**

```json
{ "id": "u2", "name": "Maya Okafor" }
```

**User** (only ever the signed-in person)

```json
{ "id": "u2", "name": "Maya Okafor", "email": "maya@example.com", "role": "engineer" }
```

`role` is `engineer` or `admin`.

**Service**

```json
{
  "id": "s3",
  "name": "Room Search",
  "description": "Finds free rooms by city and date",
  "owners": [{ "id": "u3", "name": "Daniel Reyes" }],
  "dependsOn": [{ "id": "s5", "name": "Availability" }]
}
```

`description` is `""` when there is none. Dependencies can form a loop.

**Change**

```json
{
  "id": "c1",
  "type": "deploy",
  "title": "Hide sold-out hotels from results",
  "service": { "id": "s3", "name": "Room Search" },
  "createdBy": { "id": "u3", "name": "Daniel Reyes" },
  "deployedAt": "2026-10-14T13:40:00.000Z",
  "tests": "passed",
  "linesChanged": 40,
  "url": "https://git.example.com/room-search/changes/1173"
}
```

`type` is `deploy`, `config` or `migration`. `tests` is `passed`, `failed` or `skipped`. `url` is `""` when there is none.

**Incident**

```json
{
  "id": "i1",
  "title": "Room search returns no hotels",
  "service": { "id": "s3", "name": "Room Search" },
  "severity": 1,
  "status": "investigating",
  "lead": { "id": "u2", "name": "Maya Okafor" },
  "startedAt": "2026-10-14T14:00:00.000Z",
  "resolvedAt": null,
  "causeChange": null,
  "causeNote": "",
  "timeline": [
    { "at": "2026-10-14T14:06:00.000Z", "by": { "id": "u2", "name": "Maya Okafor" }, "kind": "opened", "text": "opened a sev 1 incident" },
    { "at": "2026-10-14T14:09:00.000Z", "by": { "id": "u2", "name": "Maya Okafor" }, "kind": "note", "text": "Direct hotel links still work." },
    { "at": "2026-10-14T14:12:00.000Z", "by": { "id": "u2", "name": "Maya Okafor" }, "kind": "investigating", "text": "started investigating" }
  ]
}
```

- `severity` is 1 (worst) to 3. `status` is `open`, `investigating` or `resolved`.
- `causeChange` is a **Change**, or `null` when there is no cause yet or it wasn't a change. `causeNote` is then the reason, once resolved.
- `timeline` is oldest first. The server writes every entry.

| `kind` | `text` |
|---|---|
| `opened` | `opened a sev 1 incident` |
| `investigating` | `started investigating` |
| `lead` | `handed the lead to Tom Becker` |
| `resolved` | `resolved it in 41 min` |
| `note` | What the person typed |

Except for notes, `text` reads on from the person's name: "Maya Okafor *started investigating*".

## Accounts

### POST /api/auth/register

Who: anyone.

```json
{ "name": "Asha Rao", "email": "asha@example.com", "password": "at least 8 characters" }
```

- `name`: 1 to 60 characters. `email`: a valid address, saved in lower case. `password`: at least 8 characters and at most 72 bytes, because bcrypt ignores anything after that.
- The new user is always an `engineer`. A `role` in the body is ignored.

**201**, and sets the cookie:

```json
{ "user": { "id": "u8", "name": "Asha Rao", "email": "asha@example.com", "role": "engineer" } }
```

| Error | Message |
|---|---|
| 400 `invalid_input` | `name`: "Add your name." `email`: "Add an email like name@example.com." `password`: "Use at least 8 characters." or "Use a shorter password." |
| 409 `email_taken` | `email`: "There’s already an account with this email." |

### POST /api/auth/login

Who: anyone.

```json
{ "email": "maya@example.com", "password": "..." }
```

**200**, and sets the cookie: `{ "user": User }`

| Error | Message |
|---|---|
| 401 `wrong_login` | "That email and password don’t match." Use the same message for an unknown email, so signing in never shows who has an account. |
| 429 `too_many_attempts` | "Too many tries. Wait 15 minutes, then try again." After 20 failed tries from one address in 15 minutes. |

### POST /api/auth/logout

Who: anyone. It works without a cookie too.

**204**, no body. Clears the cookie.

### GET /api/auth/me

Who: anyone signed in. The client calls this when the page loads, and again when its tab or window comes back into use.

**200**: `{ "user": User }`

Errors: 401 `not_signed_in`, "Please sign in."

## Users

### GET /api/users

Who: anyone signed in. For the owner and hand-over pickers. Ids and names only, sorted by name.

**200**

```json
{ "users": [{ "id": "u3", "name": "Daniel Reyes" }, { "id": "u2", "name": "Maya Okafor" }] }
```

Errors: 401.

## Services

### GET /api/services

Who: anyone signed in. Sorted by name.

**200**: `{ "services": [Service] }`

Errors: 401.

### POST /api/services

Who: anyone signed in.

```json
{
  "name": "Loyalty Points",
  "description": "Points and rewards for guests",
  "ownerIds": ["u2", "u5"],
  "dependsOnIds": ["s8"]
}
```

- `name`: 1 to 60 characters, not used by another service. Upper and lower case count as the same.
- `description`: optional, up to 200 characters.
- `ownerIds`: optional. The person who creates the service is always added as an owner, even if they are not in the list.
- `dependsOnIds`: optional.

**201**: `{ "service": Service }`

| Error | Message |
|---|---|
| 400 `invalid_input` | `name`: "Give it a name." `description`: "Use at most 200 characters." `ownerIds`: "Pick people from the list." `dependsOnIds`: "Pick services from the list." |
| 409 `name_taken` | `name`: "There’s already a service called Loyalty Points." |

Also 401.

### GET /api/services/:id

Who: anyone signed in.

**200**: `{ "service": Service }`

Errors: 401, 404 "This service doesn’t exist."

### PATCH /api/services/:id

Who: its owners, or an admin.

The body has the same fields as `POST /api/services`. A field that is left out stays as it is. Here `ownerIds` is the full new list, so an owner can remove themselves as long as someone is left.

**200**: `{ "service": Service }`

| Error | Message |
|---|---|
| 400 `invalid_input` | As for `POST`, and `ownerIds`: "Pick at least one owner." `dependsOnIds`: "A service can’t depend on itself." |
| 403 `not_allowed` | "Only an owner of Room Search or an admin can edit it." |
| 409 `name_taken` | As for `POST` |

Also 401, 404.

### DELETE /api/services/:id

Who: its owners, or an admin.

**204**, no body.

| Error | Message |
|---|---|
| 403 `not_allowed` | "Only an owner of Room Search or an admin can delete it." |
| 409 `service_in_use` | "Room Search can’t be deleted yet." plus `reasons`, one line for each thing in the way |

```json
{
  "error": {
    "code": "service_in_use",
    "message": "Room Search can’t be deleted yet.",
    "reasons": ["3 changes logged", "2 incidents recorded", "Website depends on it"]
  }
}
```

Also 401, 404.

## Changes

### GET /api/changes

Who: anyone signed in. Newest `deployedAt` first.

Query: `service` (optional), a service id. An id that matches nothing gives an empty list.

**200**: `{ "changes": [Change] }`

Errors: 401.

### POST /api/changes

Who: owners of the service, or an admin.

```json
{
  "serviceId": "s3",
  "type": "deploy",
  "title": "Hide sold-out hotels from results",
  "deployedAt": "2026-10-14T13:40:00.000Z",
  "tests": "passed",
  "linesChanged": 40,
  "url": "https://git.example.com/room-search/changes/1173"
}
```

- `title`: 1 to 140 characters. `type` and `tests`: one of the values listed under **Change**.
- `deployedAt`: not in the future. The client sends `null` when the day is missing or the time typed isn't a time.
- `linesChanged`: a whole number, 0 or more. The client sends `null` when what was typed isn't a number.
- `url`: optional. Only `http://` and `https://` are accepted, because the client turns it into a link.

**201**: `{ "change": Change }`. `createdBy` is the signed-in person.

| Error | Message |
|---|---|
| 400 `invalid_input` | `serviceId`: "Pick a service." `type`: "Pick a type." `title`: "Say what changed." `deployedAt`: "Add a day and a time like 13:40." or "That’s in the future." `tests`: "Pick a test result." `linesChanged`: "Use a whole number." `url`: "Start the link with https://" |
| 403 `not_allowed` | "Only an owner of Room Search or an admin can log its changes." |

Also 401.

## Incidents

Every request that changes an incident returns the whole updated incident, so the client doesn't need to load it again.

### GET /api/incidents

Who: anyone signed in. Newest `startedAt` first.

Each item is an **Incident** without `timeline`, plus `topSuspect`: the first change in its ranking, or `null` if there are no suspects. For a resolved incident it comes from the saved ranking.

**200**

```json
{
  "incidents": [
    {
      "id": "i1",
      "title": "Room search returns no hotels",
      "service": { "id": "s3", "name": "Room Search" },
      "severity": 1,
      "status": "investigating",
      "lead": { "id": "u2", "name": "Maya Okafor" },
      "startedAt": "2026-10-14T14:00:00.000Z",
      "resolvedAt": null,
      "causeChange": null,
      "causeNote": "",
      "topSuspect": { "changeId": "c1", "title": "Hide sold-out hotels from results", "score": 80 }
    }
  ]
}
```

Errors: 401.

### POST /api/incidents

Who: anyone signed in. They become the lead.

```json
{
  "title": "Room search returns no hotels",
  "serviceId": "s3",
  "severity": 1,
  "startedAt": "2026-10-14T14:00:00.000Z"
}
```

- `title`: 1 to 140 characters. `severity`: 1, 2 or 3.
- `startedAt`: not in the future. The client sends `null` when the day is missing or the time typed isn't a time.

**201**: `{ "incident": Incident }`, with status `open` and an `opened` timeline entry.

| Error | Message |
|---|---|
| 400 `invalid_input` | `title`: "Say what’s broken." `serviceId`: "Pick the broken service." `severity`: "Pick a severity." `startedAt`: "Add a day and a time like 14:00." or "That’s in the future." |

Also 401.

### GET /api/incidents/:id

Who: anyone signed in.

**200**: `{ "incident": Incident }`

Errors: 401, 404 "This incident doesn’t exist."

### GET /api/incidents/:id/suspects

Who: anyone signed in. Best match first. On a tie the newer change comes first, then the higher id, so the order never varies. An empty list means nothing relevant changed in the 48 hours before.

While the incident is open, the server works the ranking out on each request. Once it is resolved, the server returns the ranking it saved at that moment.

**200**

```json
{
  "suspects": [
    {
      "change": { "id": "c2", "type": "config", "title": "Refresh room counts every 10 minutes", "...": "the rest of Change" },
      "score": 60,
      "reasons": [
        { "kind": "timing", "text": "4 h before", "points": 35, "max": 50 },
        { "kind": "closeness", "text": "Room Search uses it", "points": 20, "max": 30 },
        { "kind": "risk", "text": "Config change", "points": 5, "max": 20 }
      ]
    }
  ]
}
```

- `reasons` always has these three entries in this order. `score` is the sum of their `points`.
- `max` is the most points that part can give. The client uses it to draw the bars, so it needs no scoring rules of its own.

| `kind` | Example `text` |
|---|---|
| `timing` | "20 min before", "4 h before", "30 h before" |
| `closeness` | "The broken service", "Room Search uses it", "One step further" |
| `risk` | "Tests passed", "Config change", "Tests skipped, 500 lines", "Tests failed, migration, 620 lines" |

Errors: 401, 404.

### POST /api/incidents/:id/notes

Who: anyone signed in, until the incident is resolved.

```json
{ "text": "Direct hotel links still work." }
```

`text`: 1 to 1000 characters.

**201**: `{ "incident": Incident }`

Errors: 400 `text`: "Write something first.", 401, 404, 409 `already_resolved` "This incident is resolved, so notes are closed."

### PATCH /api/incidents/:id/status

Who: the incident lead, or an admin.

```json
{ "status": "investigating" }
```

`investigating` is the only value accepted. Closing an incident goes through `/resolve`, because it needs a cause.

**200**: `{ "incident": Incident }`

| Error | Message |
|---|---|
| 400 `invalid_input` | `status`: "An open incident can only move to investigating." |
| 403 `not_allowed` | "Only Maya Okafor or an admin can change this incident." |
| 409 `wrong_status` | "This incident is already being investigated." |
| 409 `already_resolved` | "This incident is already resolved." |

Also 401, 404.

### PATCH /api/incidents/:id/lead

Who: the incident lead, or an admin.

```json
{ "leadId": "u5" }
```

**200**: `{ "incident": Incident }`

| Error | Message |
|---|---|
| 400 `invalid_input` | `leadId`: "Pick who takes over." or "Maya Okafor already leads this." |
| 403 `not_allowed` | "Only Maya Okafor or an admin can change this incident." |
| 409 `already_resolved` | "This incident is already resolved." |

Also 401, 404.

### POST /api/incidents/:id/resolve

Who: the incident lead, or an admin.

Caused by a change:

```json
{ "causeChangeId": "c1" }
```

Not caused by a change:

```json
{ "causeChangeId": null, "causeNote": "The map provider had an outage." }
```

- `causeChangeId` must be there. It can be any logged change, not only a suspect, as long as it wasn't deployed after the incident started.
- `causeNote`: 1 to 500 characters, needed when `causeChangeId` is `null`. Otherwise it is ignored.

**200**: `{ "incident": Incident }`, with status `resolved`. The server also saves the ranking as it is now.

| Error | Message |
|---|---|
| 400 `invalid_input` | `causeChangeId`: "Pick what caused it." or "That change went out after the incident started." `causeNote`: "Add a short note on what it was." |
| 403 `not_allowed` | "Only Maya Okafor or an admin can change this incident." |
| 409 `wrong_status` | "Start investigating before you resolve this." |
| 409 `already_resolved` | "This incident is already resolved." |

Also 401, 404.

If two people resolve at the same moment, one gets 200 and the other gets 409 `already_resolved`. The client then loads the incident again to show who resolved it and which cause they picked.

## Activity

### GET /api/activity

Who: anyone signed in. Built from logged changes and incident timelines, newest first, at most 50 entries. Notes are left out.

Query: `service` (optional), a service id. An id that matches nothing gives an empty list.

**200**

```json
{
  "activity": [
    {
      "id": "i1-0",
      "at": "2026-10-14T14:06:00.000Z",
      "kind": "opened",
      "by": { "id": "u2", "name": "Maya Okafor" },
      "text": "opened a sev 1 incident",
      "title": "Room search returns no hotels",
      "incidentId": "i1"
    },
    {
      "id": "c1",
      "at": "2026-10-14T13:40:00.000Z",
      "kind": "deploy",
      "by": { "id": "u3", "name": "Daniel Reyes" },
      "text": "deployed Room Search",
      "title": "Hide sold-out hotels from results",
      "incidentId": null
    }
  ]
}
```

- `kind` is a change type (`deploy`, `config`, `migration`) or a timeline kind (`opened`, `investigating`, `lead`, `resolved`).
- `text` reads on from the person's name. For changes it is "deployed …", "changed config on …" or "ran a migration on …", then the service name.
- `title` is the change's or incident's title. `incidentId` is `null` for a change.
- `id` only has to be unique in the list.

Errors: 401.

## Stats

### GET /api/stats

Who: anyone signed in. Covers incidents resolved in the last 30 days, oldest first.

**200**

```json
{
  "resolvedCount": 12,
  "averageMinutesToFix": 84,
  "topSuspectHits": 7,
  "incidents": [
    {
      "id": "i9",
      "title": "Search returns nothing for some cities",
      "severity": 1,
      "resolvedAt": "2026-09-28T13:40:00.000Z",
      "minutesToFix": 38,
      "causedByChange": true,
      "causeRank": 1
    }
  ]
}
```

- `minutesToFix` runs from `startedAt` to `resolvedAt`. The average is rounded to a whole minute, and is 0 when there are no incidents.
- `topSuspectHits` counts the incidents where the cause was the first suspect.
- `causeRank` is the cause's place in the saved ranking, starting at 1. It is `null` when the cause wasn't a change, or was a change that wasn't ranked. `causedByChange` tells those two apart.

Errors: 401.

## Added while building the frontend

The plan lists the endpoints but not their fields. No endpoint was added. These parts go beyond what the plan says, each because a screen needs it:

| Where | What | Why |
|---|---|---|
| Errors, 400 and two 409s | `fields` | Puts each message next to its form field |
| `DELETE /api/services/:id`, 409 | `reasons` | The "can’t be deleted yet" box lists each thing in the way |
| `GET /api/incidents` | `topSuspect.changeId` | The Changes page marks a change that is a top suspect |
| `GET /api/incidents/:id/suspects` | `max` in each reason | Draws the bars without scoring rules in the client |
| `GET /api/stats` | `incidents` | The two dashboard charts draw one mark per incident |
| `POST /api/auth/login`, 429 | `too_many_attempts` | Slows down password guessing |
| Every incident write | Returns the whole incident | The page updates without a second request |
