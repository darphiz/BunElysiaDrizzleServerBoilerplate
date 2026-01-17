# API Benchmark Tool

A high-performance stress testing tool written in Go to benchmark the Elysia API.

## Features

- **High Concurrency**: Supports massive concurrent load (10k+ workers).
- **Auto-Tuning**: Automatically detects system limits (ulimit) and adjusts optimization.
- **Detailed Metrics**: Tracks min/max/avg latency, percentiles (p50, p90, p95, p99), and success rates.
- **Visual Reporting**: Generates HTML dashboards from JSON reports.
- **Realistic Traffic**:
    - Random pagination for `GET /posts`.
    - Data seeding (warm-up) phase.
    - Randomized payload generation for `POST /posts`.

## Configured Endpoints

| Endpoint | Method | Weight | Description                        |
| -------- | ------ | ------ | ---------------------------------- |
| `/posts` | GET    | 50%    | Fetch posts with random pagination |
| `/posts` | POST   | 50%    | Create new post with random data   |

## Usage

### 1. Run the Benchmark

```bash
cd benchmark
go run main.go -requests=10000 -concurrency=100
```

### 2. Visualize Results

Generate an HTML dashboard from the latest report:

```bash
bun visualize.ts
```

## Options

| Flag           | Default                 | Description                               |
| -------------- | ----------------------- | ----------------------------------------- |
| `-url`         | `http://localhost:8080` | Target API URL                            |
| `-requests`    | `1000`                  | Total requests to send                    |
| `-concurrency` | `100`                   | Number of parallel workers                |
| `-duration`    | `0`                     | Duration limit in seconds (0 = unlimited) |

## Example Scenarios

**Smoke Test:**

```bash
go run main.go -requests=100 -concurrency=10
```

**Stress Test (10k Users):**

```bash
go run main.go -requests=500000 -concurrency=10000
```

## Understanding Results

- **Success Rate**: >99% is ideal. <95% indicates server overload (timeouts/refusals).
- **P50 Latency**: Median response time. Low is better.
- **P99 Latency**: The "slowest" 1% of users. High P99 under load usually indicates queueing.
