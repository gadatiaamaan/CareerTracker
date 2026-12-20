# Setup Guide: Run MyCareerTrack for Yourself

MyCareerTrack is free and open source (MIT). Your copy keeps your data in your own database: nothing is shared with anyone, and there is no account to create.

Pick the option that fits:

| Option | Best for | You need |
|---|---|---|
| [A. Run it on your computer with Docker](#option-a-run-it-on-your-computer-with-docker-easiest) | Using it yourself, on one computer | Git and Docker Desktop |
| [B. Host it online with Render](#option-b-host-it-online-with-render) | Reaching it from any device, including your phone | A GitHub account and a Render account |
| [C. Run it for development](#option-c-run-it-for-development) | Changing the code | Java 21, Node.js 22 or Bun, and Docker |

Then: [turn on the AI features](#turn-on-the-ai-features) (optional), [start your own search](#start-your-own-search), and [keep your data safe](#back-up-and-update).

---

## Option A: Run it on your computer with Docker (easiest)

No Java or Node.js needed; Docker builds and runs everything.

1. **Install** [Git](https://git-scm.com/downloads) and [Docker Desktop](https://www.docker.com/products/docker-desktop/), then start Docker Desktop.
2. **Download the code:**
   ```bash
   git clone https://github.com/gadatiaamaan/MyCareerTrack.git
   cd MyCareerTrack
   ```
3. **(Optional) Turn on AI:** copy the settings file and add a key ([how to get one](#turn-on-the-ai-features)):
   ```bash
   cp server/.env.example server/.env
   ```
4. **Start it:**
   ```bash
   docker compose --profile app up -d --build
   ```
   The first build takes a few minutes. Later starts take seconds.
5. **Open http://localhost:8080.**

The app and its database only listen on your own computer (`127.0.0.1`), so no sign-in is needed. Your data lives in a Docker volume and survives restarts and updates.

| To… | Run |
|---|---|
| Stop it (data is kept) | `docker compose --profile app down` |
| Start it again | `docker compose --profile app up -d` |
| See what it's doing | `docker compose --profile app logs -f app` |
| Update to the latest version | `git pull` then `docker compose --profile app up -d --build` |

## Option B: Host it online with Render

The repository includes a [Render Blueprint](../render.yaml) that creates the app, a PostgreSQL database, and a random sign-in password for you.

1. **Put the code on your GitHub:** fork this repository (the **Fork** button on GitHub), or push your own copy.
2. **Create a Render account** at [render.com](https://render.com) and connect your GitHub.
3. In Render, choose **New → Blueprint**, select your repository, and confirm.
4. When asked for `OPENAI_API_KEY`, paste your key, or leave it empty to run without AI. To use Gemini instead, see [AI on a hosted copy](#ai-on-a-hosted-copy).
5. When the deploy finishes, open the **mycareertrack** service, go to **Environment**, and copy the generated **`APP_PASSWORD`**. Open the service's URL and sign in with it.

Good to know before relying on it:

- **Free web services sleep** after 15 idle minutes; the next visit takes about a minute to wake up.
- **Free databases expire 30 days after they are created.** For your real search, upgrade the database to a paid plan (from a few dollars a month), or [back up](#back-up-and-update) regularly.
- **Keep `APP_PASSWORD` set.** Without it, anyone with the link could read your data and spend your AI credit.

### Use a Netlify address

The Render address already serves the whole app, so this is optional. Netlify can host the React frontend, but not the Java server or the database, so you need both.

1. **Set up Render first** (the steps above), and note your service's address, such as `https://mycareertrack.onrender.com`.
2. **If your addresses differ from this repository's,** change the Render address in [`netlify.toml`](../netlify.toml) and `CORS_ALLOWED_ORIGIN` in [`render.yaml`](../render.yaml), then push.
3. **In Netlify,** choose **Add new project → Import an existing project** and select the repository. `netlify.toml` supplies every build setting.

The first visit after a quiet spell shows a "Starting MyCareerTrack" screen until Render wakes up. Netlify waits at most 26 seconds for an answer, so if a slow AI request is cut off, refresh: it may still have finished.

Any other host that runs a Docker container with PostgreSQL works too (Railway, Fly.io, a VPS). Set `DATABASE_URL` (or `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`), `APP_PASSWORD`, `SESSION_COOKIE_SECURE=true`, and `FORWARD_HEADERS_STRATEGY=native`. The README's [Hosting](../README.md#hosting) section lists every setting.

## Option C: Run it for development

Requirements: Java 21, Node.js 22 (or [Bun](https://bun.sh)), and Docker.

```bash
git clone https://github.com/gadatiaamaan/MyCareerTrack.git
cd MyCareerTrack
docker compose up -d                               # PostgreSQL only

cp server/.env.example server/.env                 # optional: add an AI key
export $(grep -v '^#' server/.env | xargs)
cd server && ./mvnw spring-boot:run                # API on http://localhost:8080

cd ../frontend && bun install && bun run dev       # app on http://localhost:5173 (in a second terminal)
```

Tests: `cd server && ./mvnw test` (Docker must be running), and `cd frontend && bun run lint && bun run build`. See the [README](../README.md) and [CONTRIBUTING notes](../README.md#contributing) for the architecture and conventions.

---

## Turn on the AI features

AI powers autofill, profile match, tailored resumes, cover letters, and resume (PDF or text) import. Everything else works without it. Put the settings in `server/.env` (create it from `server/.env.example`), then restart the app.

**OpenAI (paid, very cheap):** create a key at [platform.openai.com/api-keys](https://platform.openai.com/api-keys) and add billing credit ($5 lasts a long time; each action costs a fraction of a cent). Set a monthly spending limit under Billing → Limits.

```bash
OPENAI_API_KEY=sk-...
```

**Google Gemini (free tier):** create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), no card needed.

```bash
OPENAI_API_KEY=your-gemini-key
OPENAI_BASE_URL=https://generativelanguage.googleapis.com
SPRING_AI_OPENAI_CHAT_COMPLETIONS_PATH=/v1beta/openai/chat/completions
OPENAI_MODEL=gemini-3.5-flash-lite
```

The free tier has rate limits, and Google may use free-tier requests to improve its products. MyCareerTrack never sends your email address or phone number. If Google retires the model, pick a current one from Google AI Studio.

Any other OpenAI-compatible service works the same way (for example Groq, or a local model through Ollama): set its key, base URL, and model.

### AI on a hosted copy

On Render (or any host), add the same variables in the service's **Environment** settings instead of a file, then redeploy.

**Never commit your key.** `server/.env` is already excluded from git.

## Start your own search

1. Open the app. On an empty tracker, the Dashboard offers to **load sample data**. Try it to see every feature, or skip it.
2. If you loaded it, remove it when you're done exploring: **Settings → Remove sample data** (anything you added is kept), or **Delete all data** to start completely fresh.
3. Fill in your **Profile**, or import it from a LinkedIn export or your resume. Set a weekly goal.
4. Add your first application. The [User Guide](USER_GUIDE.md) covers everything else.

## Back up and update

- **Quick copy of your applications:** All Jobs → **Export CSV**.
- **Full backup** (everything, including your profile), with Option A or C:
  ```bash
  docker exec mycareertrack-postgres pg_dump -U postgres -Fc mycareertrack > mycareertrack-backup.dump
  ```
  Restoring, and backing up a hosted database, are covered in the README's [Backup and Restore](../README.md#backup-and-restore).
- **Updating:** `git pull`, then rebuild (Option A: `docker compose --profile app up -d --build`; Render redeploys automatically when your GitHub copy changes). Database changes are applied automatically and never delete your data.

## Troubleshooting

| Problem | Fix |
|---|---|
| `port is already allocated` for 5432 | Another PostgreSQL is running on your computer. Stop it, or change the left side of `"127.0.0.1:5432:5432"` in `docker-compose.yml` (for example `5433`). |
| `port is already allocated` for 8080 | Something else uses port 8080. Change the left side of `"127.0.0.1:8080:8080"` and open that port instead. |
| AI buttons are disabled | No key is set, or the app wasn't restarted after adding it. Settings shows whether AI is on. |
| "The AI service did not respond" | The provider is busy or the key is wrong. Try again in a minute; check the key. On Gemini, try another model. |
| "Couldn't read that page" when autofilling | The site blocks automated reading. Use **Paste text** instead. |
| The hosted app takes a minute to open | A free Render service was asleep. It stays awake while in use. |
| Signed out on a hosted copy | Sessions last 14 days. Sign in again with `APP_PASSWORD`. |
