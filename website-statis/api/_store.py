import json
import os
import tempfile
from datetime import datetime, timezone

STATE_PATH = os.path.join(tempfile.gettempdir(), "foodbridge_state.json")


def _now():
    return datetime.now(timezone.utc).isoformat()


def _empty():
    return {
        "state": {
            "fb_users": [],
            "fb_mbg": [],
            "fb_panti": [],
            "fb_tps": [],
            "fb_surplus": [],
            "fb_logs": [],
            "fb_notif": [],
            "fb_alloc": [],
        },
        "updatedAt": _now(),
    }


def read_state():
    try:
        with open(STATE_PATH, "r", encoding="utf-8") as handle:
            data = json.load(handle)
        if isinstance(data, dict) and isinstance(data.get("state"), dict):
            return data
    except (OSError, ValueError):
        pass
    return _empty()


def write_state(payload):
    state = payload.get("state") if isinstance(payload, dict) else None
    if not isinstance(state, dict):
        state = {}
    data = {
        "state": state,
        "updatedAt": payload.get("updatedAt") if isinstance(payload, dict) and payload.get("updatedAt") else _now(),
    }
    temp_path = STATE_PATH + ".tmp"
    with open(temp_path, "w", encoding="utf-8") as handle:
        json.dump(data, handle, ensure_ascii=False)
    os.replace(temp_path, STATE_PATH)
    return data
