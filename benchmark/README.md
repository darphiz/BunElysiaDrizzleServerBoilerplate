# Elysia API Benchmark Tool

A high-performance stress testing and benchmarking tool for the Elysia API, written in Go.

## Features

- 🚀 **High Concurrency**: Send thousands of concurrent requests
- 📊 **Comprehensive Metrics**: Track response times, success rates, and throughput
- 📈 **Latency Percentiles**: P50, P90, P95, P99 latency measurements
- 💾 **Memory Monitoring**: Track memory usage of the benchmark tool
- 🎯 **Multi-Endpoint Testing**: Tests GET and POST endpoints
- 🎲 **Random Data Generation**: Generates random post entities for realistic testing
- 📁 **JSON Export**: Exports detailed reports for further analysis

## Tested Endpoints

| Endpoint     | Method | Weight | Description                        |
| ------------ | ------ | ------ | ---------------------------------- |
| `/posts`     | GET    | 40%    | Fetch all posts                    |
| `/posts/:id` | GET    | 30%    | Fetch a single post by ID          |
| `/posts`     | POST   | 30%    | Create a new post with random data |

## Prerequisites

- Go 1.21 or later
- The Elysia API server running (default: `http://localhost:8080`)

## Usage

### Basic Usage

```bash
# Navigate to the benchmark directory
cd benchmark

# Run with default settings (1000 requests, 100 concurrent workers)
go run main.go
```

### Custom Configuration

```bash
# Send 5000 requests with 200 concurrent workers
go run main.go -requests=5000 -concurrency=200

# Test against a different URL
go run main.go -url=http://api.example.com:3000

# High load test: 10,000 requests with 500 concurrent workers
go run main.go -requests=10000 -concurrency=500
```

### Build and Run

```bash
# Build the binary
go build -o elysia-bench

# Run the binary
./elysia-bench -requests=5000 -concurrency=200
```

## Command Line Options

| Flag           | Default                 | Description                                 |
| -------------- | ----------------------- | ------------------------------------------- |
| `-url`         | `http://localhost:8080` | Base URL of the API                         |
| `-requests`    | `1000`                  | Total number of requests to send            |
| `-concurrency` | `100`                   | Number of concurrent workers                |
| `-duration`    | `0`                     | Duration in seconds (0 = use request count) |

## Output

### Console Report

The tool provides a colorful console report with:

- **Overall Statistics**: Total duration, requests/sec, success rate
- **Per-Endpoint Metrics**: Breakdown by each endpoint with latency stats
- **Memory Statistics**: Memory usage of the benchmark tool itself
- **Availability Assessment**: Rating based on success rate

### JSON Export

Each run exports a detailed JSON report file named:

```
benchmark_report_YYYY-MM-DD_HH-MM-SS.json
```

Example JSON structure:

```json
{
  "timestamp": "2026-01-14T17:35:00+01:00",
  "summary": {
    "total_duration_ms": 5234,
    "total_requests": 1000,
    "successful_requests": 998,
    "failed_requests": 2,
    "success_rate": 99.8,
    "requests_per_second": 191.05
  },
  "memory": {
    "alloc_mb": 12.45,
    "total_alloc_mb": 156.78,
    "sys_mb": 24.56,
    "gc_cycles": 12
  },
  "endpoints": {
    "GET /posts": {
      "total_requests": 400,
      "avg_latency_us": 2340,
      "p95_latency_us": 4500,
      ...
    },
    ...
  }
}
```

## Interpreting Results

### Success Rate

- **99.99%+**: Enterprise-grade availability
- **99.9%+**: Production-ready
- **99%+**: Acceptable for most use cases
- **95%+**: Needs improvement
- **< 95%**: Requires immediate attention

### Latency Percentiles

- **P50**: Median response time (50% of requests are faster)
- **P90**: 90% of requests are faster than this
- **P95**: Useful for SLA definitions
- **P99**: Tail latency (important for worst-case scenarios)

## Tips for Accurate Benchmarking

1. **Warm up the server** before running benchmarks
2. **Run multiple benchmark sessions** to get consistent results
3. **Monitor server resources** (CPU, memory) during the test
4. **Start with lower concurrency** and gradually increase
5. **Test in a similar environment** to production

## Example Test Scenarios

### Smoke Test

```bash
go run main.go -requests=100 -concurrency=10
```

### Load Test

```bash
go run main.go -requests=5000 -concurrency=100
```

### Stress Test

```bash
go run main.go -requests=10000 -concurrency=500
```

### Spike Test

```bash
go run main.go -requests=1000 -concurrency=1000
```
