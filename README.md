# Bun + Elysia + Drizzle Boilerplate

A production-ready API boilerplate built for high performance and scalability.

## Stack

- **Runtime**: Bun
- **Framework**: ElysiaJS
- **ORM**: Drizzle (with `postgres.js` driver for maximum performance)
- **Database**: PostgreSQL
- **Cache**: Redis
- **Logging**: Pino

## Features

- Scalable module-based architecture
- Type-safe database interactions
- Integrated Redis caching
- Production-grade logging
- Docker Compose setup for consistent environments
- Comprehensive test suite (Unit & Integration)
- Standardized API response format
- Benchmark tool included (Go-based)

## Getting Started

### Prerequisites

- Bun runtime installed
- Docker and Docker Compose installed

### Installation

1. Install dependencies:
    ```bash
    bun install
    ```
2. Start infrastructure (Postgres + Redis):
    ```bash
    docker compose up -d
    ```
3. Run database migrations:
    ```bash
    bun run db:migrate
    ```

### Running the App

- **Development**:
    ```bash
    bun run dev
    ```
- **Production**:
    ```bash
    bun run start
    ```

### Testing

- Run all tests:
    ```bash
    bun test
    ```

## Benchmarking

This boilerplate includes a Go-based benchmark tool designed to stress-test standard endpoints.

1. Navigate to the benchmark directory:
    ```bash
    cd benchmark
    ```
2. Run the benchmark:
    ```bash
    go run main.go -requests=10000 -concurrency=100
    ```
