# WhatChanged

When something breaks, the first question is "what changed?"

WhatChanged keeps every deploy and config change in one place. When an incident opens, it ranks the recent changes most likely to have caused it, and says why. The ranking uses fixed rules, not AI, so anyone can check a score by hand.

![An incident with its timeline and ranked suspects](docs/screenshots/incident.png)

## Features

- **Suspect ranking.** Every change in the 48 hours before an incident gets a score out of 100, with a reason for every point.
- **Incidents** move from open to investigating to resolved. Resolving needs a cause: a logged change, or a note saying it wasn't one.
- **Services** and what they depend on, as a map and as a list.
- **Changes:** deploys, config changes and migrations, with their test result and size.
- **Dashboard:** the average time to fix, and how often the top suspect was the real cause.
- **Access rules.** Only a service's owners can change it or log its changes. Only an incident's lead can hand it over or resolve it. An admin can do both. Every refusal says who can.

| | |
|---|---|
| ![List of incidents](docs/screenshots/incidents.png) | ![Map of services](docs/screenshots/services.png) |
| ![Dashboard](docs/screenshots/dashboard.png) | ![An incident on a phone](docs/screenshots/phone.png) |

## How the score works

| Timing (up to 50) | | Closeness (up to 30) | | Risk (up to 20) | |
|---|---|---|---|---|---|
| Up to 1 hour before | 50 | The broken service | 30 | Tests failed or skipped | 10 |
| Up to 6 hours | 35 | A service it depends on | 20 | Config change or migration | 5 |
| Up to 24 hours | 20 | One step further | 10 | More than 300 lines | 5 |
| Up to 48 hours | 5 | | | | |

Example: Room Search breaks at 14:00, and it depends on Availability.

| Change | Timing | Closeness | Risk | Score |
|---|---|---|---|---|
| Room Search deploy at 13:40, tests passed, 40 lines | 50 | 30 | 0 | **80** |
| Availability config change at 10:00, tests passed, 5 lines | 35 | 20 | 5 | **60** |
| Room Search deploy 30 hours earlier, tests skipped, 500 lines | 5 | 30 | 15 | **50** |

The points are sensible guesses, not measured. The dashboard shows how often the top suspect was right, which is how a team would tune them.

## Technologies

- **MongoDB** with Mongoose
- **Express 5** on Node.js, with Zod for validation, bcryptjs for passwords and a signed cookie for sign-in
- **React 19** with React Router and Vite, in plain JavaScript and plain CSS
- **Tests:** Vitest, Supertest, a temporary in-memory MongoDB, and React Testing Library

## Architecture

```mermaid
flowchart LR
  B[React client] -->|/api, JSON| R[Routes]
  subgraph Express server
    R --> S[Services: the rules]
    S --> K[Suspect score]
  end
  S --> D[(MongoDB)]
```

```
client/src/
  api/          every request goes through here
  components/   one component per file
  pages/        one file per page
  mock/         sample data, for working without a server
server/src/
  routes/       read the request, call a service, send the reply
  services/     the rules (suspects.js has the score)
  models/       what is saved in MongoDB
  middleware/   sign-in check, sign-in limit, errors
server/seed/    demo data
docs/api.md     every request and response
```

Three decisions worth knowing:

- **The score never touches the database.** It gets the incident, services and changes, and returns the ranking, so it is easy to test.
- **When an incident is resolved, its ranking is saved.** Later changes can't rewrite history.
- **Two people can't resolve the same incident.** The update only goes through if the incident is still as it was read. The second person is told who was first.

## Setup

You need **Node.js 22.13 or newer** and **MongoDB** running on your computer. With Docker, this starts one:

```
docker run -d -p 27017:27017 mongo:7
```

Server:

```
cd server
npm ci
cp .env.example .env
```

Open `.env` and fill in `JWT_SECRET`. This makes one:

```
node -e "console.log(crypto.randomBytes(32).toString('hex'))"
```

Client:

```
cd ../client
npm ci
```

## Run

In one terminal:

```
cd server
npm run seed
npm start
```

In a second one:

```
cd client
npm run dev
```

Open http://localhost:5173.

`npm run seed` fills an empty database with a made-up hotel booking company: 7 people, 10 services, 25 changes, 3 unresolved incidents and 12 resolved ones. In that data the average time to fix is 1 h 24 min, and the top suspect was right 7 of 12 times. To start again, run `npm run seed -- --reset`, which deletes everything in that database first.

Everyone's password is `sample-login`:

| Email | What to try |
|---|---|
| `maya@example.com` | Leads "Room search returns no hotels". Resolve it. |
| `liam@example.com` | Can't change that incident or Room Search. See the refusals. |
| `nora@example.com` | The admin |

To see the client without a server or database, run `npm run dev:mock` in `client`.

## Tests

Run `npm test` in `server`, and again in `client`. The server tests cover the scoring example and its exact time limits, dependency loops, every access rule, and two people acting at the same moment.

## How Code0 was used

<!-- TODO(Suresh): fill this in from CODE0-LOG.md. List only sessions you ran yourself. -->

| | Task 1: server setup | Task 2 | Task 3 |
|---|---|---|---|
| **What I asked for** | An Express server with a health check and one error format | TODO | TODO |
| **How Code0 helped** | Planned the files, wrote them and added a first test file | TODO | TODO |
| **What I checked myself** | TODO | TODO | TODO |
| **What was wrong** | Its tests didn't start after a fresh install, because a package was missing from the lock file. Its error names didn't match `docs/api.md`, because my prompt told it not to open that folder. | TODO | TODO |
| **Outcome** | Kept the structure. The install and the error names were fixed afterwards, outside Code0. | TODO | TODO |

## Known limitations

- The points are guesses, and only changes someone logged can be ranked.
- Built for one server process. Work that must not overlap waits in a queue in memory, so more than one server would need database transactions.
- Sign-in allows 20 failed tries per address in 15 minutes. Behind a hosting proxy, everyone would count as one address until Express's `trust proxy` is set. Registering has no limit.
- Signing out clears the cookie in that browser. A copy made before that would work until its 7 days end.
- Pages don't update by themselves when someone else changes something.
- If the connection drops after a form is saved but before the reply arrives, sending it again saves it twice.
- Lists aren't split into pages, and accounts can't be edited or deleted.
- The dashboard counts the last 30 days, so older demo data drops off it. Run the seed again to refresh it.

## Help received

<!-- TODO(Suresh): check that every line is true, and add your friend's name if they agree. -->

- A friend helped plan the project and set up the tools.
- **Claude** (an AI assistant) made the screen design, the React client, and the server after its first setup, including its tests and demo data. It also drafted this README.
- **GPT** reviewed the plan and the code. Its findings were checked one by one before anything was changed.
- The font is Geist, under the SIL Open Font License (`client/src/assets/fonts/geist-license.txt`).
