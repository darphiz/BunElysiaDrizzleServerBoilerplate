# Contributing

Thanks for your interest in contributing to this project.

## Getting started

1. **Fork and clone** the repo.
2. **Install dependencies:** `bun install`
3. **Copy env:** `cp .env.example .env` and fill in your local values.
4. **Start infrastructure:** `docker compose up -d` (Postgres + Redis)
5. **Run migrations:** `bun run db:migrate`
6. **Start dev server:** `bun run dev`

## Making changes

- Create a **branch** for your work: `git checkout -b feature/your-feature` or `fix/your-fix`.
- Follow existing **code style** (ESLint + Prettier are configured).
- **Test** your changes: `bun test`
- **Lint** before committing: `bun run lint`

## Submitting changes

1. **Commit** with a clear message (e.g. `Add health check endpoints`).
2. **Push** your branch and open a **Pull Request**.
3. Describe what you changed and why; link any related issues.

## Project structure

- `src/core/` – shared utilities, DB, Redis, logger, middleware
- `src/modules/` – feature modules (e.g. posts, health)
- `src/db/` – schema and migrations
- `config/` – environment-specific config

## Questions?

Open an issue and we can discuss.
