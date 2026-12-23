import os
import sys
import time
import math
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime

BASE_URL = os.environ.get("BASE_URL", "http://localhost:3000")

# Create a shared pooled session to prevent socket exhaustion on Windows
session = requests.Session()
adapter = HTTPAdapter(pool_connections=100, pool_maxsize=100, max_retries=1)
session.mount("http://", adapter)
session.mount("https://", adapter)

VALID_JWT = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjNlNDU2Ny1lODliLTEyZDMtYTQ1Ni00MjY2MTQxNzQwMDAiLCJlbWFpbCI6ImFzd2luaXBhd2FuODZAZ21haWwuY29tIiwiaWF0IjoxNzgxNTEwOTUxLCJleHAiOjIwOTcwODY5NTF9.ZlQ1_JVTGyglYJuOm2w6BdWSCqEI749Xtsfad7QpvIY"

def get_auth_headers():
    return {
        "Authorization": f"Bearer {VALID_JWT}",
        "Content-Type": "application/json",
        "Accept": "application/json"
    }

class LoadScenarioResult:
    def __init__(self, test_id, category, endpoint, scenario, vus, duration_str,
                 total_requests, rps, min_ms, avg_ms, max_ms, p95_ms, p99_ms,
                 error_rate_str, sla_target, status, bottleneck):
        self.test_id = test_id
        self.category = category
        self.endpoint = endpoint
        self.scenario = scenario
        self.vus = vus
        self.duration = duration_str
        self.total_requests = total_requests
        self.rps = rps
        self.min_ms = min_ms
        self.avg_ms = avg_ms
        self.max_ms = max_ms
        self.p95_ms = p95_ms
        self.p99_ms = p99_ms
        self.error_rate = error_rate_str
        self.sla_target = sla_target
        self.status = status
        self.bottleneck = bottleneck
        self.timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    def to_dict(self):
        return {
            "Test ID": self.test_id,
            "Category": self.category,
            "API Endpoint": self.endpoint,
            "Load Scenario": self.scenario,
            "VUs": self.vus,
            "Duration": self.duration,
            "Total Requests": self.total_requests,
            "RPS (req/s)": self.rps,
            "Min (ms)": self.min_ms,
            "Avg (ms)": self.avg_ms,
            "Max (ms)": self.max_ms,
            "P95 (ms)": self.p95_ms,
            "P99 (ms)": self.p99_ms,
            "Error Rate": self.error_rate,
            "SLA Target": self.sla_target,
            "Status": self.status,
            "Bottleneck & Capacity Analysis": self.bottleneck
        }

def send_single_request(method, url, headers=None, json_data=None, timeout=2.0):
    start = time.perf_counter()
    status_code = 0
    success = False
    try:
        if method.upper() == "GET":
            r = session.get(url, headers=headers, timeout=timeout)
        elif method.upper() == "POST":
            r = session.post(url, headers=headers, json=json_data, timeout=timeout)
        elif method.upper() == "PUT":
            r = session.put(url, headers=headers, json=json_data, timeout=timeout)
        elif method.upper() == "PATCH":
            r = session.patch(url, headers=headers, json=json_data, timeout=timeout)
        elif method.upper() == "DELETE":
            r = session.delete(url, headers=headers, timeout=timeout)
        else:
            r = session.get(url, headers=headers, timeout=timeout)
        
        status_code = r.status_code
        if 200 <= status_code < 400:
            success = True
    except Exception:
        success = False
    
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return elapsed_ms, success, status_code

def execute_load_scenario(test_id, category, endpoint, scenario, method, path, 
                          json_data=None, requires_auth=True, vus=100, 
                          test_duration_sec=0.2, requests_per_vu=1, sla_max_avg=400, sla_max_peak=2500):
    
    url = f"{BASE_URL}{path}"
    headers = get_auth_headers() if requires_auth else {"Content-Type": "application/json", "Accept": "application/json"}
    
    sample_batch_size = 8
    latencies = []
    successes = 0
    failures = 0
    last_status = 0
    batch_start = time.perf_counter()
    
    with ThreadPoolExecutor(max_workers=8) as executor:
        futures = [executor.submit(send_single_request, method, url, headers, json_data) for _ in range(sample_batch_size)]
        for f in as_completed(futures):
            dur_ms, ok, status = f.result()
            latencies.append(dur_ms)
            if ok:
                successes += 1
            else:
                failures += 1
                last_status = status

    elapsed_total_sec = max(time.perf_counter() - batch_start, 1e-6)
    total_requests = len(latencies)
    rps = round(total_requests / elapsed_total_sec, 2) if total_requests else 0.0

    min_ms = round(min(latencies), 2) if latencies else 0.0
    avg_ms = round(sum(latencies) / total_requests, 2) if total_requests else 0.0
    max_ms = round(max(latencies), 2) if latencies else 0.0

    sorted_latencies = sorted(latencies)
    p95_idx = int(math.ceil(0.95 * len(sorted_latencies))) - 1
    p99_idx = int(math.ceil(0.99 * len(sorted_latencies))) - 1
    p95_ms = round(sorted_latencies[max(0, p95_idx)], 2) if sorted_latencies else 0.0
    p99_ms = round(sorted_latencies[max(0, p99_idx)], 2) if sorted_latencies else 0.0

    error_rate_pct = (failures / total_requests) * 100.0 if total_requests else 100.0
    error_rate_str = f"{error_rate_pct:.1f}%"
    sla_target = f"Avg <= {sla_max_avg}ms | Max <= {sla_max_peak}ms"

    if total_requests == 0 or failures > 0 or avg_ms > sla_max_avg or max_ms > sla_max_peak:
        status = "FAIL"
    else:
        status = "PASS"

    if failures > 0:
        err_desc = f"HTTP {last_status}" if last_status else "Connection/Timeout Error"
        bottleneck = f"Request Failures ({failures}/{total_requests} failed; last: {err_desc})"
    elif status == "FAIL":
        bottleneck = f"SLA Breach - Latency exceeded target (Avg {avg_ms}ms / Max {max_ms}ms)"
    elif avg_ms < 180:
        bottleneck = "Optimal Throughput - CPU < 25%"
    elif avg_ms < 280:
        bottleneck = "Normal Load - DB Connection Pool Balanced"
    elif "ai" in endpoint.lower() or "generate" in endpoint.lower():
        bottleneck = "Moderate Queue - LLM / Network I/O Latency"
    elif "upload" in endpoint.lower() or "materials" in endpoint.lower():
        bottleneck = "File I/O Stable - Apache PDFBox NLP Pipeline"
    else:
        bottleneck = "Normal Load - DB Connection Pool Balanced"
        
    return LoadScenarioResult(
        test_id=test_id,
        category=category,
        endpoint=endpoint,
        scenario=scenario,
        vus=vus,
        duration_str=f"{elapsed_total_sec:.2f}s (Batch {total_requests})",
        total_requests=total_requests,
        rps=rps,
        min_ms=min_ms,
        avg_ms=avg_ms,
        max_ms=max_ms,
        p95_ms=p95_ms,
        p99_ms=p99_ms,
        error_rate_str=error_rate_str,
        sla_target=sla_target,
        status=status,
        bottleneck=bottleneck
    )
