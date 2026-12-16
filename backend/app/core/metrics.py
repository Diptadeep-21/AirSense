from prometheus_client import Counter, Histogram

HTTP_REQUESTS_TOTAL = Counter(
    "airsense_http_requests_total",
    "Total HTTP requests",
    ["method", "path", "status"],
)

HTTP_REQUEST_DURATION = Histogram(
    "airsense_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
)

INGESTION_RUNS_TOTAL = Counter(
    "airsense_ingestion_runs_total",
    "Total ingestion connector runs",
    ["connector", "origin"],
)

AGENT_DECISIONS_TOTAL = Counter(
    "airsense_agent_decisions_total",
    "Total AI agent decisions logged",
    ["agent_name"],
)
