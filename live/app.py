"""SIRI-SM stop board WSGI service. Serve behind HTTPS with a threaded WSGI worker."""
import json
import os
import threading
import time
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
from xml.etree import ElementTree

network = Path(__file__).resolve().parents[1] / "docs/network.json"
stop_codes = {s[0]: s[3] for s in json.loads(network.read_text())["stops"]}
cache = {}
pending = set()
requests = deque()
lock = threading.Lock()
limit = int(os.getenv("SIRI_REQUESTS_PER_MINUTE", "12"))
ttl = int(os.getenv("SIRI_CACHE_SECONDS", "30"))

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

def instant(value):
    try:
        stamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return stamp.timestamp() if stamp.tzinfo else None
    except (ValueError, AttributeError):
        return None

def predictions(xml, stop_id, stop_code, now):
    root = ElementTree.fromstring(xml)
    for node in root.iter():
        node.tag = node.tag.rsplit("}", 1)[-1]
    delivery = root.find(".//StopMonitoringDelivery")
    if delivery is None or delivery.find("ErrorCondition") is not None or delivery.findtext("Status", "true").lower() == "false":
        raise ValueError("Unavailable delivery")
    result = []
    for visit in delivery.findall("MonitoredStopVisit"):
        journey = visit.find("MonitoredVehicleJourney")
        if journey is None or journey.findtext("Monitored", "true").lower() == "false":
            continue
        call = journey.find("MonitoredCall")
        if call is None or call.findtext("StopPointRef") != stop_code:
            continue
        recorded = visit.findtext("RecordedAtTime")
        arrival = call.findtext("ExpectedArrivalTime")
        stamp, eta = instant(recorded), instant(arrival)
        route = journey.findtext("LineRef")
        if stamp is None or eta is None or not route or not 0 <= now-stamp < 90 or eta < now:
            continue
        result.append(dict(stopId=stop_id, routeId=route, recordedAt=recorded, expectedArrival=arrival))
    return sorted(result, key=lambda item: instant(item["expectedArrival"]))

def arrivals(stop_id):
    endpoint, key = os.getenv("SIRI_XML_URL", ""), os.getenv("SIRI_KEY", "")
    if not key or urlsplit(endpoint).scheme != "https" or urlsplit(endpoint).query:
        return "503 Service Unavailable", {}
    now = time.monotonic()
    with lock:
        cached = cache.get(stop_id)
        if cached and now-cached[0] < ttl:
            return "200 OK", cached[1]
        while requests and now-requests[0] >= 60:
            requests.popleft()
        if stop_id in pending or len(requests) >= limit:
            return "429 Too Many Requests", {}
        pending.add(stop_id)
        requests.append(now)
    try:
        params = urlencode(dict(Key=key, MonitoringRef=stop_codes[stop_id]))
        with build_opener(NoRedirect).open(endpoint+"?"+params, timeout=6) as response:
            xml = response.read(2_000_001)
        if len(xml) > 2_000_000:
            raise ValueError("Response too large")
        data = dict(arrivals=predictions(xml, stop_id, stop_codes[stop_id], time.time()),
                    fetchedAt=datetime.now(timezone.utc).isoformat())
        with lock:
            cache[stop_id] = (time.monotonic(), data)
        return "200 OK", data
    except (OSError, ValueError, ElementTree.ParseError):
        return "503 Service Unavailable", {}
    finally:
        with lock:
            pending.discard(stop_id)

def application(env, respond):
    stop_id = parse_qs(env.get("QUERY_STRING", "")).get("stop", [""])[0]
    if env["PATH_INFO"] != "/arrivals":
        status, data = "404 Not Found", {}
    elif env["REQUEST_METHOD"] != "GET":
        status, data = "405 Method Not Allowed", {}
    elif stop_id not in stop_codes:
        status, data = "400 Bad Request", {}
    else:
        status, data = arrivals(stop_id)
    respond(status, [("Content-Type", "application/json"), ("Cache-Control","no-store"),
                     ("Access-Control-Allow-Origin","https://shalmoni.github.io")])
    return [json.dumps(data).encode()]
