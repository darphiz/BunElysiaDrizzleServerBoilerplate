package main

import (
	"bytes"
	"encoding/json"
	"flag"
	"fmt"
	"math/rand"
	"net"
	"net/http"
	"os"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
)

type Post struct {
	Title      string `json:"title"`
	Content    string `json:"content"`
	AuthorName string `json:"authorName"`
}

// APIResponse represents the response from the API
type APIResponse struct {
	Message string      `json:"message"`
	Data    interface{} `json:"data"`
	Errors  interface{} `json:"errors"`
}

// RequestResult holds the result of a single request
type RequestResult struct {
	Duration   time.Duration
	StatusCode int
	Success    bool
	Endpoint   string
	Method     string
	Error      error
}

// EndpointStats holds statistics for a single endpoint
type EndpointStats struct {
	Endpoint     string
	Method       string
	TotalReqs    int64
	SuccessReqs  int64
	FailedReqs   int64
	TotalLatency time.Duration
	MinLatency   time.Duration
	MaxLatency   time.Duration
	Latencies    []time.Duration
}

// BenchmarkConfig holds the configuration for the benchmark
type BenchmarkConfig struct {
	BaseURL         string
	TotalRequests   int
	Concurrency     int
	Duration        time.Duration
	EndpointWeights map[string]int
}

// BenchmarkReport holds the final report
type BenchmarkReport struct {
	StartTime       time.Time
	EndTime         time.Time
	TotalDuration   time.Duration
	TotalRequests   int64
	SuccessRequests int64
	FailedRequests  int64
	RequestsPerSec  float64
	EndpointStats   map[string]*EndpointStats
}

// SystemLimits holds detected system resource limits
type SystemLimits struct {
	MaxOpenFiles     uint64
	CurrentOpenFiles uint64
	SafeConcurrency  int
}

var (
	adjectives = []string{
		"Amazing", "Beautiful", "Creative", "Dynamic", "Elegant",
		"Fantastic", "Gorgeous", "Harmonious", "Innovative", "Joyful",
		"Kinetic", "Luminous", "Magnificent", "Novel", "Outstanding",
		"Pristine", "Quantum", "Radiant", "Spectacular", "Transformative",
	}
	nouns = []string{
		"Adventure", "Breakthrough", "Challenge", "Discovery", "Experience",
		"Framework", "Gateway", "Horizon", "Innovation", "Journey",
		"Knowledge", "Landscape", "Milestone", "Narrative", "Opportunity",
		"Paradigm", "Quest", "Revolution", "Solution", "Transformation",
	}
	verbs = []string{
		"exploring", "building", "creating", "designing", "engineering",
		"facilitating", "generating", "harnessing", "implementing", "joining",
		"kindling", "launching", "manifesting", "navigating", "orchestrating",
	}
)

// getSystemLimits detects file descriptor limits and calculates safe concurrency
func getSystemLimits() SystemLimits {
	var rLimit syscall.Rlimit
	err := syscall.Getrlimit(syscall.RLIMIT_NOFILE, &rLimit)
	if err != nil {
		return SystemLimits{
			MaxOpenFiles:     1024,
			CurrentOpenFiles: 1024,
			SafeConcurrency:  100,
		}
	}

	maxFiles := rLimit.Cur

	reservedFDs := uint64(100)
	fdsPerConnection := uint64(4)

	var safeConcurrency int
	if maxFiles > reservedFDs {
		safeConcurrency = int((maxFiles - reservedFDs) / fdsPerConnection)
	} else {
		safeConcurrency = 50 // Minimum fallback
	}

	if safeConcurrency > 10000 {
		safeConcurrency = 10000
	}

	return SystemLimits{
		MaxOpenFiles:     rLimit.Max,
		CurrentOpenFiles: rLimit.Cur,
		SafeConcurrency:  safeConcurrency,
	}
}

// tryIncreaseUlimit attempts to increase the soft limit to the hard limit
func tryIncreaseUlimit() (before, after uint64, success bool) {
	var rLimit syscall.Rlimit
	err := syscall.Getrlimit(syscall.RLIMIT_NOFILE, &rLimit)
	if err != nil {
		return 0, 0, false
	}

	before = rLimit.Cur

	if rLimit.Cur < rLimit.Max {
		rLimit.Cur = rLimit.Max
		err = syscall.Setrlimit(syscall.RLIMIT_NOFILE, &rLimit)
		if err != nil {
			return before, before, false
		}

		err = syscall.Getrlimit(syscall.RLIMIT_NOFILE, &rLimit)
		if err != nil {
			return before, before, false
		}
		return before, rLimit.Cur, true
	}

	return before, before, false
}

func main() {
	runtime.GOMAXPROCS(runtime.NumCPU())

	baseURL := flag.String("url", "http://localhost:8080", "Base URL of the API")
	totalReqs := flag.Int("requests", 1000, "Total number of requests to send")
	concurrency := flag.Int("concurrency", 0, "Number of concurrent workers (0 = auto-detect)")
	durationSecs := flag.Int("duration", 0, "Duration in seconds (0 = use request count)")
	autoTune := flag.Bool("auto", true, "Auto-tune concurrency based on system limits")

	flag.Parse()

	printBanner()

	// Detect and display system limits
	fmt.Printf("\n🔧 \033[1;36mSystem Resource Detection\033[0m\n")

	before, after, increased := tryIncreaseUlimit()
	if increased {
		fmt.Printf("   ├── File Descriptors:  %d → %d (auto-increased! ✅)\n", before, after)
	} else {
		fmt.Printf("   ├── File Descriptors:  %d (current limit)\n", before)
	}

	limits := getSystemLimits()
	fmt.Printf("   ├── Hard Limit:        %d\n", limits.MaxOpenFiles)
	fmt.Printf("   └── Safe Concurrency:  %d (calculated)\n", limits.SafeConcurrency)

	finalConcurrency := *concurrency
	if finalConcurrency == 0 || *autoTune {
		if *concurrency == 0 {
			finalConcurrency = limits.SafeConcurrency
			fmt.Printf("\n   ℹ️  Auto-detected concurrency: %d\n", finalConcurrency)
		} else if *concurrency > limits.SafeConcurrency {
			fmt.Printf("\n   ⚠️  Requested %d exceeds safe limit %d\n", *concurrency, limits.SafeConcurrency)
			if *autoTune {
				finalConcurrency = limits.SafeConcurrency
				fmt.Printf("   ℹ️  Auto-tuned to: %d (use --auto=false to override)\n", finalConcurrency)
			} else {
				finalConcurrency = *concurrency
				fmt.Printf("   ⚠️  Proceeding with %d (may cause 'too many open files' errors)\n", finalConcurrency)
			}
		}
	}

	config := BenchmarkConfig{
		BaseURL:       *baseURL,
		TotalRequests: *totalReqs,
		Concurrency:   finalConcurrency,
		Duration:      time.Duration(*durationSecs) * time.Second,
		EndpointWeights: map[string]int{
			"GET /posts":  50,
			"POST /posts": 50,
		},
	}

	fmt.Printf("\n📋 \033[1;36mBenchmark Configuration\033[0m\n")
	fmt.Printf("   ├── Base URL:         %s\n", config.BaseURL)
	fmt.Printf("   ├── Total Requests:   %d\n", config.TotalRequests)
	fmt.Printf("   ├── Concurrency:      %d workers\n", config.Concurrency)
	fmt.Printf("   ├── CPU Cores:        %d\n", runtime.NumCPU())
	if config.Duration > 0 {
		fmt.Printf("   └── Duration:         %s\n", config.Duration)
	} else {
		fmt.Printf("   └── Mode:             Request count based\n")
	}

	fmt.Println("\n🔥 Warming up connection...")
	warmUp(config.BaseURL)

	report := runBenchmark(config)

	printReport(report)

	exportReport(report)
}

func printBanner() {
	banner := `
╔═══════════════════════════════════════════════════════════════════════════╗
║                                                                           ║
║   ███████╗██╗  ██╗   ██╗███████╗██╗ █████╗     ██████╗ ███████╗███╗   ██╗ ║
║   ██╔════╝██║  ╚██╗ ██╔╝██╔════╝██║██╔══██╗    ██╔══██╗██╔════╝████╗  ██║ ║
║   █████╗  ██║   ╚████╔╝ ███████╗██║███████║    ██████╔╝█████╗  ██╔██╗ ██║ ║
║   ██╔══╝  ██║    ╚██╔╝  ╚════██║██║██╔══██║    ██╔══██╗██╔══╝  ██║╚██╗██║ ║
║   ███████╗███████╗██║   ███████║██║██║  ██║    ██████╔╝███████╗██║ ╚████║ ║
║   ╚══════╝╚══════╝╚═╝   ╚══════╝╚═╝╚═╝  ╚═╝    ╚═════╝ ╚══════╝╚═╝  ╚═══╝ ║
║                                                                           ║
║                    🚀 API Stress Test & Benchmark Tool 🚀                  ║
║                         Powered by Go Concurrency                          ║
╚═══════════════════════════════════════════════════════════════════════════╝`
	fmt.Println("\033[1;35m" + banner + "\033[0m")
}

func warmUp(baseURL string) {
	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Get(baseURL + "/posts")
	if err != nil {
		fmt.Printf("   ⚠️  Warning: Could not connect to %s: %v\n", baseURL, err)
		fmt.Println("   Make sure the server is running!")
		return
	}
	defer resp.Body.Close()
	fmt.Println("   ✅ Connection established!")

	fmt.Println("\n📝 Seeding initial data...")
	seedCount := 100
	client.Timeout = 30 * time.Second

	for i := 0; i < seedCount; i++ {
		post := generateRandomPost()
		body, _ := json.Marshal(post)
		req, _ := http.NewRequest("POST", baseURL+"/posts", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
		resp, err := client.Do(req)
		if err == nil {
			resp.Body.Close()
		}
	}
	fmt.Printf("   ✅ Created %d seed posts!\n", seedCount)
}

func generateRandomPost() Post {
	adj := adjectives[rand.Intn(len(adjectives))]
	noun := nouns[rand.Intn(len(nouns))]
	verb := verbs[rand.Intn(len(verbs))]

	title := fmt.Sprintf("%s %s", adj, noun)
	content := fmt.Sprintf("This is an article about %s the art of %s. "+
		"We explore how %s %s can transform our understanding of %s. "+
		"The journey of %s starts here, with insights into %s and beyond. "+
		"Random data: %d-%d-%d",
		verb, strings.ToLower(noun),
		strings.ToLower(adj), strings.ToLower(noun), strings.ToLower(nouns[rand.Intn(len(nouns))]),
		strings.ToLower(noun), strings.ToLower(nouns[rand.Intn(len(nouns))]),
		rand.Intn(10000), rand.Intn(10000), rand.Intn(10000))

	authors := []string{"Alice", "Bob", "Charlie", "Diana", "Eve", "Frank", "Grace", "Henry"}
	author := authors[rand.Intn(len(authors))]

	return Post{
		Title:      title,
		Content:    content,
		AuthorName: author,
	}
}

func selectEndpoint(weights map[string]int) string {
	total := 0
	for _, w := range weights {
		total += w
	}

	r := rand.Intn(total)
	cumulative := 0
	for endpoint, weight := range weights {
		cumulative += weight
		if r < cumulative {
			return endpoint
		}
	}
	return "GET /posts"
}

func makeRequest(client *http.Client, baseURL, endpoint string) RequestResult {
	result := RequestResult{
		Endpoint: endpoint,
	}

	var req *http.Request
	var err error

	switch endpoint {
	case "GET /posts":
		result.Method = "GET"
		page := rand.Intn(10) + 1
		pageSize := (rand.Intn(5) + 1) * 10
		sort := "desc"
		if rand.Intn(2) == 0 {
			sort = "asc"
		}
		url := fmt.Sprintf("%s/posts?page=%d&pageSize=%d&sort=%s", baseURL, page, pageSize, sort)
		req, err = http.NewRequest("GET", url, nil)

	case "POST /posts":
		result.Method = "POST"
		post := generateRandomPost()
		body, _ := json.Marshal(post)
		req, err = http.NewRequest("POST", baseURL+"/posts", bytes.NewBuffer(body))
		req.Header.Set("Content-Type", "application/json")
	}

	if err != nil {
		result.Error = err
		return result
	}

	start := time.Now()
	resp, err := client.Do(req)
	result.Duration = time.Since(start)

	if err != nil {
		result.Error = err
		return result
	}
	defer resp.Body.Close()

	result.StatusCode = resp.StatusCode
	result.Success = resp.StatusCode >= 200 && resp.StatusCode < 300

	return result
}

func runBenchmark(config BenchmarkConfig) *BenchmarkReport {
	fmt.Println("\n⚡ Starting benchmark...")

	transport := &http.Transport{
		MaxIdleConns:        config.Concurrency * 4,
		MaxIdleConnsPerHost: config.Concurrency * 4,
		MaxConnsPerHost:     config.Concurrency * 4,
		IdleConnTimeout:     90 * time.Second,
		DisableCompression:  true,
		DialContext: (&net.Dialer{
			Timeout:   10 * time.Second,
			KeepAlive: 30 * time.Second,
			DualStack: true,
		}).DialContext,
		TLSHandshakeTimeout:   10 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		ResponseHeaderTimeout: 30 * time.Second,
		ForceAttemptHTTP2:     false,
	}

	client := &http.Client{
		Transport: transport,
		Timeout:   60 * time.Second,
	}

	var wg sync.WaitGroup
	var totalReqs, successReqs, failedReqs int64
	results := make(chan RequestResult, config.Concurrency*20)

	endpointStats := make(map[string]*EndpointStats)
	var statsMutex sync.Mutex

	for endpoint := range config.EndpointWeights {
		endpointStats[endpoint] = &EndpointStats{
			Endpoint:   endpoint,
			MinLatency: time.Hour,
			Latencies:  make([]time.Duration, 0),
		}
	}

	startTime := time.Now()

	// Progress tracking
	progressTicker := time.NewTicker(500 * time.Millisecond)
	done := make(chan bool)

	go func() {
		for {
			select {
			case <-progressTicker.C:
				current := atomic.LoadInt64(&totalReqs)
				elapsed := time.Since(startTime).Seconds()
				rps := float64(current) / elapsed
				progress := float64(current) / float64(config.TotalRequests) * 100

				fmt.Printf("\r   📊 Progress: %5.1f%% | Requests: %d/%d | RPS: %.1f    ",
					progress, current, config.TotalRequests, rps)
			case <-done:
				progressTicker.Stop()
				return
			}
		}
	}()

	// Result collector goroutine
	go func() {
		for result := range results {
			statsMutex.Lock()
			stats := endpointStats[result.Endpoint]
			stats.TotalReqs++
			stats.TotalLatency += result.Duration
			stats.Latencies = append(stats.Latencies, result.Duration)

			if result.Duration < stats.MinLatency {
				stats.MinLatency = result.Duration
			}
			if result.Duration > stats.MaxLatency {
				stats.MaxLatency = result.Duration
			}

			if result.Success {
				stats.SuccessReqs++
			} else {
				stats.FailedReqs++
			}
			statsMutex.Unlock()
		}
	}()

	// Worker pool with semaphore pattern
	sem := make(chan struct{}, config.Concurrency)

	for i := 0; i < config.TotalRequests; i++ {
		sem <- struct{}{}
		wg.Add(1)

		go func() {
			defer wg.Done()
			defer func() { <-sem }()

			endpoint := selectEndpoint(config.EndpointWeights)
			result := makeRequest(client, config.BaseURL, endpoint)

			atomic.AddInt64(&totalReqs, 1)
			if result.Success {
				atomic.AddInt64(&successReqs, 1)
			} else {
				atomic.AddInt64(&failedReqs, 1)
			}

			results <- result
		}()
	}

	wg.Wait()
	endTime := time.Now()
	done <- true
	close(results)

	time.Sleep(100 * time.Millisecond)

	fmt.Println()

	return &BenchmarkReport{
		StartTime:       startTime,
		EndTime:         endTime,
		TotalDuration:   endTime.Sub(startTime),
		TotalRequests:   totalReqs,
		SuccessRequests: successReqs,
		FailedRequests:  failedReqs,
		RequestsPerSec:  float64(totalReqs) / endTime.Sub(startTime).Seconds(),
		EndpointStats:   endpointStats,
	}
}

func calculatePercentile(latencies []time.Duration, percentile float64) time.Duration {
	if len(latencies) == 0 {
		return 0
	}

	sorted := make([]time.Duration, len(latencies))
	copy(sorted, latencies)
	sort.Slice(sorted, func(i, j int) bool {
		return sorted[i] < sorted[j]
	})

	index := int(float64(len(sorted)-1) * percentile / 100)
	return sorted[index]
}

func printReport(report *BenchmarkReport) {
	successRate := float64(report.SuccessRequests) / float64(report.TotalRequests) * 100

	fmt.Println("\n" + strings.Repeat("═", 75))
	fmt.Println("\033[1;32m                         📈 BENCHMARK RESULTS 📈\033[0m")
	fmt.Println(strings.Repeat("═", 75))

	fmt.Println("\n\033[1;36m┌─ Overall Statistics ─────────────────────────────────────────────────────┐\033[0m")
	fmt.Printf("│  Total Duration:      %-52s │\n", report.TotalDuration.Round(time.Millisecond))
	fmt.Printf("│  Total Requests:      %-52d │\n", report.TotalRequests)
	fmt.Printf("│  Successful:          %-52d │\n", report.SuccessRequests)
	fmt.Printf("│  Failed:              %-52d │\n", report.FailedRequests)
	fmt.Printf("│  Success Rate:        %-52s │\n", fmt.Sprintf("%.2f%%", successRate))
	fmt.Printf("│  Requests/sec:        %-52s │\n", fmt.Sprintf("%.2f", report.RequestsPerSec))
	fmt.Println("\033[1;36m└───────────────────────────────────────────────────────────────────────────┘\033[0m")

	fmt.Println("\n\033[1;33m┌─ Endpoint Statistics ────────────────────────────────────────────────────┐\033[0m")

	endpoints := []string{"GET /posts", "GET /posts/:id", "POST /posts"}
	for _, endpoint := range endpoints {
		stats := report.EndpointStats[endpoint]
		if stats == nil || stats.TotalReqs == 0 {
			continue
		}

		avgLatency := time.Duration(0)
		if stats.TotalReqs > 0 {
			avgLatency = stats.TotalLatency / time.Duration(stats.TotalReqs)
		}

		p50 := calculatePercentile(stats.Latencies, 50)
		p90 := calculatePercentile(stats.Latencies, 90)
		p95 := calculatePercentile(stats.Latencies, 95)
		p99 := calculatePercentile(stats.Latencies, 99)

		endpointSuccessRate := float64(stats.SuccessReqs) / float64(stats.TotalReqs) * 100

		fmt.Println("│                                                                           │")
		fmt.Printf("│  \033[1;37m%-20s\033[0m                                                     │\n", endpoint)
		fmt.Printf("│    Requests:       %-8d  |  Success Rate:  %6.2f%%                     │\n",
			stats.TotalReqs, endpointSuccessRate)
		fmt.Printf("│    Avg Latency:    %-8s  |  Min: %-10s  Max: %-10s        │\n",
			avgLatency.Round(time.Microsecond), stats.MinLatency.Round(time.Microsecond), stats.MaxLatency.Round(time.Microsecond))
		fmt.Printf("│    Percentiles:    p50=%-7s  p90=%-7s  p95=%-7s  p99=%-7s │\n",
			p50.Round(time.Microsecond), p90.Round(time.Microsecond), p95.Round(time.Microsecond), p99.Round(time.Microsecond))
	}
	fmt.Println("\033[1;33m└───────────────────────────────────────────────────────────────────────────┘\033[0m")

	fmt.Println("\n\033[1;34m┌─ Availability Assessment ─────────────────────────────────────────────────┐\033[0m")
	var availabilityRating string
	var availabilityColor string
	if successRate >= 99.99 {
		availabilityRating = "EXCELLENT (99.99%+ availability - Enterprise grade)"
		availabilityColor = "\033[1;32m"
	} else if successRate >= 99.9 {
		availabilityRating = "GREAT (99.9%+ availability - Production ready)"
		availabilityColor = "\033[1;32m"
	} else if successRate >= 99 {
		availabilityRating = "GOOD (99%+ availability - Acceptable for most use cases)"
		availabilityColor = "\033[1;33m"
	} else if successRate >= 95 {
		availabilityRating = "FAIR (95%+ availability - Needs improvement)"
		availabilityColor = "\033[1;33m"
	} else {
		availabilityRating = "POOR (Below 95% - Requires immediate attention)"
		availabilityColor = "\033[1;31m"
	}
	fmt.Printf("│  %s%-67s\033[0m │\n", availabilityColor, availabilityRating)
	fmt.Println("\033[1;34m└───────────────────────────────────────────────────────────────────────────┘\033[0m")

	fmt.Println()
}

func exportReport(report *BenchmarkReport) {
	exportData := map[string]interface{}{
		"timestamp": time.Now().Format(time.RFC3339),
		"summary": map[string]interface{}{
			"total_duration_ms":   report.TotalDuration.Milliseconds(),
			"total_requests":      report.TotalRequests,
			"successful_requests": report.SuccessRequests,
			"failed_requests":     report.FailedRequests,
			"success_rate":        float64(report.SuccessRequests) / float64(report.TotalRequests) * 100,
			"requests_per_second": report.RequestsPerSec,
		},
		"endpoints": map[string]interface{}{},
	}

	endpoints := exportData["endpoints"].(map[string]interface{})
	for endpoint, stats := range report.EndpointStats {
		if stats.TotalReqs == 0 {
			continue
		}

		avgLatency := time.Duration(0)
		if stats.TotalReqs > 0 {
			avgLatency = stats.TotalLatency / time.Duration(stats.TotalReqs)
		}

		endpoints[endpoint] = map[string]interface{}{
			"total_requests": stats.TotalReqs,
			"successful":     stats.SuccessReqs,
			"failed":         stats.FailedReqs,
			"success_rate":   float64(stats.SuccessReqs) / float64(stats.TotalReqs) * 100,
			"avg_latency_us": avgLatency.Microseconds(),
			"min_latency_us": stats.MinLatency.Microseconds(),
			"max_latency_us": stats.MaxLatency.Microseconds(),
			"p50_latency_us": calculatePercentile(stats.Latencies, 50).Microseconds(),
			"p90_latency_us": calculatePercentile(stats.Latencies, 90).Microseconds(),
			"p95_latency_us": calculatePercentile(stats.Latencies, 95).Microseconds(),
			"p99_latency_us": calculatePercentile(stats.Latencies, 99).Microseconds(),
		}
	}

	jsonData, err := json.MarshalIndent(exportData, "", "  ")
	if err != nil {
		fmt.Printf("Error exporting report: %v\n", err)
		return
	}

	filename := fmt.Sprintf("benchmark_report_%s.json", time.Now().Format("2006-01-02_15-04-05"))
	err = os.WriteFile(filename, jsonData, 0644)
	if err != nil {
		fmt.Printf("Error writing report file: %v\n", err)
		return
	}

	fmt.Printf("📁 Report exported to: \033[1;36m%s\033[0m\n\n", filename)
}
