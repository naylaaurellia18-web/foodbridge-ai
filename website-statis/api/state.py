import json

from _store import read_state, write_state

HEADERS = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


def _parse_body(request):
    raw = getattr(request, "body", b"") or b""
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8", errors="replace")
    elif not isinstance(raw, str):
        raw = str(raw)
    try:
        parsed = json.loads(raw or "{}")
    except ValueError:
        return {}
    return parsed if isinstance(parsed, dict) else {}


def handler(request):
    method = (getattr(request, "method", "GET") or "GET").upper()
    if method == "OPTIONS":
        return {"statusCode": 204, "headers": HEADERS, "body": ""}
    if method == "GET":
        payload = read_state()
    elif method == "POST":
        payload = write_state(_parse_body(request))
    else:
        return {
            "statusCode": 405,
            "headers": HEADERS,
            "body": json.dumps({"error": "method_not_allowed"}, ensure_ascii=False),
        }
    return {
        "statusCode": 200,
        "headers": HEADERS,
        "body": json.dumps(payload, ensure_ascii=False),
    }
