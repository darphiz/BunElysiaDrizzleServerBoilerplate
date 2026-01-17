import { readdir } from 'node:fs/promises';

// Find the latest benchmark report
const files = await readdir('./');
const reportFiles = files.filter((f) => f.startsWith('benchmark_report_') && f.endsWith('.json'));

if (reportFiles.length === 0) {
    console.error('❌ No benchmark reports found!');
    process.exit(1);
}

// Sort by timestamp in filename (assuming standard format)
reportFiles.sort().reverse();
const latestReportFile = reportFiles[0];
console.log(`📊 Generating visualization for: ${latestReportFile}`);

const reportContent = await Bun.file(latestReportFile).text();
const reportData = JSON.parse(reportContent);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Elysia Benchmark Report</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Outfit', sans-serif; }
        .glass {
            background: rgba(255, 255, 255, 0.05);
            backdrop-filter: blur(10px);
            border: 1px solid rgba(255, 255, 255, 0.1);
        }
    </style>
</head>
<body class="bg-gray-950 text-gray-100 min-h-screen p-8">
    <div class="max-w-7xl mx-auto space-y-8">
        
        <!-- Header -->
        <div class="flex justify-between items-end border-b border-gray-800 pb-6">
            <div>
                <h1 class="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">Benchmark Report</h1>
                <p class="text-gray-400 mt-2">Generated from ${latestReportFile}</p>
            </div>
            <div class="text-right">
                <div class="text-sm text-gray-500">Timestamp</div>
                <div class="text-xl">${new Date(reportData.timestamp).toLocaleString()}</div>
            </div>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div class="glass rounded-2xl p-6">
                <div class="text-sm text-gray-400">Total Requests</div>
                <div class="text-3xl font-bold mt-2">${reportData.summary.total_requests.toLocaleString()}</div>
            </div>
            <div class="glass rounded-2xl p-6">
                <div class="text-sm text-gray-400">Throughput (RPS)</div>
                <div class="text-3xl font-bold mt-2 text-blue-400">${reportData.summary.requests_per_second.toFixed(2)}</div>
            </div>
             <div class="glass rounded-2xl p-6">
                <div class="text-sm text-gray-400">Success Rate</div>
                <div class="text-3xl font-bold mt-2 ${reportData.summary.success_rate >= 99 ? 'text-green-400' : reportData.summary.success_rate >= 95 ? 'text-yellow-400' : 'text-red-400'}">
                    ${reportData.summary.success_rate.toFixed(2)}%
                </div>
            </div>
            <div class="glass rounded-2xl p-6">
                <div class="text-sm text-gray-400">Duration</div>
                <div class="text-3xl font-bold mt-2">${(reportData.summary.total_duration_ms / 1000).toFixed(2)}s</div>
            </div>
        </div>

        <!-- Charts Row 1 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <!-- Latency Chart -->
            <div class="glass rounded-2xl p-6">
                <h3 class="text-xl font-semibold mb-6">Latency Distribution (P95)</h3>
                <canvas id="latencyChart"></canvas>
            </div>

            <!-- Status Chart -->
            <div class="glass rounded-2xl p-6">
                <h3 class="text-xl font-semibold mb-6">Request Outcomes</h3>
                <canvas id="statusChart"></canvas>
            </div>
        </div>

        <!-- Detailed Metrics Table -->
        <div class="glass rounded-2xl p-8 overflow-hidden">
            <h3 class="text-xl font-semibold mb-6">Endpoint Performance</h3>
            <div class="overflow-x-auto">
                <table class="w-full text-left">
                    <thead>
                        <tr class="text-gray-400 border-b border-gray-800">
                            <th class="pb-4">Endpoint</th>
                            <th class="pb-4 text-right">Requests</th>
                            <th class="pb-4 text-right">Success Rate</th>
                            <th class="pb-4 text-right">Avg (ms)</th>
                            <th class="pb-4 text-right">P50 (ms)</th>
                            <th class="pb-4 text-right">P95 (ms)</th>
                            <th class="pb-4 text-right">P99 (ms)</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-800">
                        ${Object.entries(reportData.endpoints)
                            .map(
                                ([endpoint, stats]: [string, any]) => `
                        <tr>
                            <td class="py-4 font-medium text-blue-400">${endpoint}</td>
                            <td class="py-4 text-right text-gray-300">${stats.total_requests}</td>
                            <td class="py-4 text-right ${stats.success_rate > 99 ? 'text-green-400' : 'text-red-400'}">${stats.success_rate.toFixed(2)}%</td>
                            <td class="py-4 text-right text-yellow-100">${(stats.avg_latency_us / 1000).toFixed(2)}</td>
                            <td class="py-4 text-right text-gray-400">${(stats.p50_latency_us / 1000).toFixed(2)}</td>
                            <td class="py-4 text-right text-gray-400">${(stats.p95_latency_us / 1000).toFixed(2)}</td>
                            <td class="py-4 text-right text-gray-400">${(stats.p99_latency_us / 1000).toFixed(2)}</td>
                        </tr>
                        `
                            )
                            .join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>

    <script>
        // Data Prep
        const endpoints = ${JSON.stringify(Object.keys(reportData.endpoints))};
        const stats = ${JSON.stringify(Object.values(reportData.endpoints))};
        
        // Latency Chart
        new Chart(document.getElementById('latencyChart'), {
            type: 'bar',
            data: {
                labels: endpoints,
                datasets: [
                    {
                        label: 'Average Latency (ms)',
                        data: stats.map(s => s.avg_latency_us / 1000),
                        backgroundColor: 'rgba(59, 130, 246, 0.5)',
                        borderColor: '#3b82f6',
                        borderWidth: 1
                    },
                    {
                        label: 'P95 Latency (ms)',
                        data: stats.map(s => s.p95_latency_us / 1000),
                        backgroundColor: 'rgba(234, 179, 8, 0.5)',
                        borderColor: '#eab308',
                        borderWidth: 1
                    }
                ]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { labels: { color: '#9ca3af' } }
                },
                scales: {
                    y: { 
                        beginAtZero: true,
                        grid: { color: 'rgba(255,255,255,0.05)' },
                        ticks: { color: '#9ca3af' }
                    },
                    x: {
                        grid: { display: false },
                        ticks: { color: '#9ca3af' }
                    }
                }
            }
        });

        // Status Chart
        new Chart(document.getElementById('statusChart'), {
            type: 'doughnut',
            data: {
                labels: ['Success', 'Failed'],
                datasets: [{
                    data: [${reportData.summary.successful_requests}, ${reportData.summary.failed_requests}],
                    backgroundColor: ['#22c55e', '#ef4444'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: 'bottom', labels: { color: '#9ca3af' } }
                }
            }
        });
    </script>
</body>
</html>`;

await Bun.write('report.html', html);
console.log('✅ Visualization generated: report.html');
console.log('👉 Open report.html in your browser to view the dashboard');
