<img src="frontend/src/assets/logo.svg" width="48" height="48" alt="">

# WhatChanged

**Something broke. Which recent change most likely caused it?**

WhatChanged keeps every deploy and config change in one place. When an incident opens, it ranks the recent changes most likely to have caused it, and says why. The ranking uses fixed rules, not AI, so anyone can check a score by hand.

Built with the **MERN stack**: MongoDB, Express, React and Node.js.

![Opening an incident, checking the top suspect and resolving it](docs/screenshots/demo.gif)

[Features](#features) · [How the score works](#how-the-score-works) · [Architecture](#architecture) · [Run it](#run-it) · [Tests](#tests) · [How Code0 was used](#how-code0-was-used) · [Limits](#known-limitations)

## Why

When a system breaks, the first question is "what changed?" The answer is usually spread over chats, deploy logs and people's memory. During an outage nobody has time to search, so this app puts the changes in order and shows what to check first.

## Features

### See what to check first

Every change in the 48 hours before the incident gets a score out of 100, with a reason for every point. The timeline shows what happened when, and "Where they sit" shows which services are involved.

![An incident with its timeline, ranked suspects and affected services](docs/screenshots/incident.png)

### Follow every incident

An incident goes from open to investigating to resolved. The list shows the top suspect for each one, and recent activity from the whole team.

![The incidents list with the top suspect for each incident](docs/screenshots/incidents.png)

### Know what depends on what

A change in one service can break another. The map shows the links, what is broken now and what changed in the last 48 hours.

![A map of services and what they depend on](docs/screenshots/services.png)

### Log a change in seconds

Deploys, config changes and migrations, with their test result and size. Both count towards the score.

![The form for logging a change](docs/screenshots/log-change.png)

### Learn if the ranking is any good

Resolving an incident needs a cause: a logged change, or a note saying it wasn't one. The dashboard uses that to show how often the top suspect was right, and how long fixes take.

![The dashboard with the average time to fix and how often the top suspect was right](docs/screenshots/dashboard.png)

### Clear access rules

| | Anyone signed in | A service's owners | An incident's lead | An admin |
|---|---|---|---|---|
| See everything, add a service, open an incident, add notes | Yes | Yes | Yes | Yes |
| Change a service or log its changes | | Yes | | Yes |
| Investigate, hand over or resolve an incident | | | Yes | Yes |

The server checks every rule, and every refusal says who can do it.

![Locked buttons, with a line saying who can use them](docs/screenshots/locked.png)

### Works on a phone

<img src="docs/screenshots/phone-list.png" width="300" alt="The incidents list on a phone"> <img src="docs/screenshots/phone.png" width="300" alt="An incident on a phone">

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
  B[React frontend] -->|/api, JSON| R[Routes]
  subgraph Express backend
    R --> S[Services: the rules]
    S --> K[Suspect score]
  end
  S --> D[(MongoDB)]
```

```
frontend/src/
  api/          every request goes through here
  components/   one component per file
  pages/        one file per page
  mock/         sample data, for working without a server
backend/src/
  routes/       read the request, call a service, send the reply
  services/     the rules (suspects.js has the score)
  models/       what is saved in MongoDB
  middleware/   sign-in check, sign-in limit, errors
backend/seed/   demo data
docs/api.md     every request and response
```

Three decisions worth knowing:

- **The score never touches the database.** It gets the incident, services and changes, and returns the ranking, so it is easy to test.
- **When an incident is resolved, its ranking is saved.** Later changes can't rewrite history.
- **Two people can't resolve the same incident.** The update only goes through if the incident is still as it was read. The second person is told who was first.

Every request and response is described in [docs/api.md](docs/api.md).

## Run it

You need **Node.js 22.13 or newer** and **MongoDB** running on your computer. With Docker, this starts one:

```
docker run -d -p 27017:27017 mongo:7
```

**1. Get the code**

```
git clone https://github.com/suresh4330/Friga-Assignment.git
cd Friga-Assignment
```

**2. Set up the backend**

```
cd backend
npm ci
cp .env.example .env
```

Open `.env` and fill in `JWT_SECRET`. This makes one:

```
node -e "console.log(crypto.randomBytes(32).toString('hex'))"
```

**3. Add the demo data and start the backend**

```
npm run seed
npm start
```

**4. Start the frontend**, in a second terminal, from the `Friga-Assignment` folder

```
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and sign in. Everyone's password is `sample-login`:

| Email | What to try |
|---|---|
| `maya@example.com` | Leads "Room search returns no hotels". Resolve it. |
| `liam@example.com` | Can't change that incident or Room Search. See the refusals. |
| `nora@example.com` | The admin |

The demo data is a made-up hotel booking company: 7 people, 10 services, 25 changes, 3 unresolved incidents and 12 resolved ones. In it, the average time to fix is 1 h 24 min, and the top suspect was right 7 of 12 times. To start again, run `npm run seed -- --reset` in `backend`, which deletes everything in that database first.

**Only want a quick look?** `npm run dev:mock` in `frontend` runs the whole app on sample data, without a server or database.

## Tests

Run `npm test` in `backend`, and again in `frontend`. The backend tests cover the scoring example and its exact time limits, dependency loops, every access rule, and two people acting at the same moment.

## How Code0 was used

### Task 1: server setup

- **What I asked for:** an Express server with a health check and one error format.
- **How Code0 helped:** it planned the files, wrote them and added a first test file.
- **What was wrong:** its tests didn't start after a fresh install, because a package was missing from the lock file. Its error names didn't match `docs/api.md`, because my prompt told it not to open that folder.
- **Outcome:** I kept the structure. The install and the error names were fixed afterwards, outside Code0.

## Known limitations

- The points are guesses, and only changes someone logged can be ranked.
- Built for one server process. Work that must not overlap waits in a queue in memory, so more than one server would need database transactions.
- Sign-in allows 20 failed tries per address in 15 minutes. Behind a hosting proxy, everyone would count as one address until Express's `trust proxy` is set. Registering has no limit.
- Signing out clears the cookie in that browser. A copy made before that would work until its 7 days end.
- Pages don't update by themselves when someone else changes something.
- If the connection drops after a form is saved but before the reply arrives, sending it again saves it twice.
- Lists aren't split into pages, and accounts can't be edited or deleted.
- The dashboard counts the last 30 days, so older demo data drops off it. Run the seed again to refresh it.

## What I'd build next

1. **Log deploys automatically** from GitHub Actions, with a key for each service. People forget to log things by hand.
2. **Tune the points** from resolved incidents, once there are enough of them.
3. **Update pages live** when someone else changes an incident.

## How this compares

Frigga's own products work on the same problem at a much bigger scale. [Shankh](https://frigga.cloud/product/shankh) brings the right people together for an incident and attaches the last few deploys. [Vörr](https://frigga.cloud/vor) uses AI to answer why something broke, from code, deploys and monitoring. WhatChanged explores one small step: putting recent changes in order with fixed rules, so the reason for each score can be checked by hand.

## Help received

- A friend helped plan the project and set up the tools.
- **Claude** (an AI assistant) made the screen design, the React frontend, and the backend after its first setup, including its tests and demo data. It also drafted this README.
- **GPT** reviewed the plan and the code. Its findings were checked one by one before anything was changed.
- The font is Geist, under the SIL Open Font License (`frontend/src/assets/fonts/geist-license.txt`).
