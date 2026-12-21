import json

HEADERS = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
}


def handler(request):
    return {
        "statusCode": 200,
        "headers": HEADERS,
        "body": json.dumps({"status": "ok", "service": "foodbridge-state-api"}, ensure_ascii=False),
    }
