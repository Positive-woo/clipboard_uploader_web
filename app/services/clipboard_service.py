import json
from datetime import datetime
from pathlib import Path

LOG_FILE = Path("clipboard.log")
ALIAS_FILE = Path("device_aliases.json")


def save_clipboard_payload(payload: dict[str, str | int]) -> None:
    received_at = datetime.now().isoformat(timespec="seconds")
    device_id = str(payload["uuid"])
    trigger = str(payload["trigger"])
    clipboard = str(payload["clipboard"])

    print("")
    print("=" * 60)
    print(f"[{received_at}] clipboard upload received")
    print(f"device   : {device_id}")
    print(f"trigger  : {trigger}")
    print("message  :")
    print(clipboard)
    print("=" * 60)

    log_entry = {
        "received_at": received_at,
        "uuid": device_id,
        "trigger": trigger,
        "clipboard": clipboard,
    }

    with LOG_FILE.open("a", encoding="utf-8") as file:
        file.write(json.dumps(log_entry, ensure_ascii=False) + "\n")


def get_recent_clipboards(limit: int = 20) -> list[dict[str, str]]:
    if not LOG_FILE.exists():
        return []

    lines = LOG_FILE.read_text(encoding="utf-8").splitlines()
    recent_lines = lines[-limit:]
    items: list[dict[str, str]] = []

    for line in recent_lines:
        try:
            items.append(json.loads(line))
        except json.JSONDecodeError:
            items.append(
                {
                    "received_at": "",
                    "uuid": "unknown",
                    "trigger": "unknown",
                    "clipboard": line,
                }
            )

    return items


def get_device_threads(limit_per_device: int = 10) -> list[dict[str, object]]:
    aliases = load_aliases()
    devices: dict[str, dict[str, object]] = {}

    for item in get_recent_clipboards(limit=500):
        device_id = item.get("uuid", "unknown")
        device = devices.setdefault(
            device_id,
            {
                "uuid": device_id,
                "alias": aliases.get(device_id, ""),
                "trigger": item.get("trigger", ""),
                "received_at": item.get("received_at", ""),
                "messages": [],
            },
        )
        device["alias"] = aliases.get(device_id, "")
        device["trigger"] = item.get("trigger", "")
        device["received_at"] = item.get("received_at", "")
        device["messages"].append(
            {
                "received_at": item.get("received_at", ""),
                "trigger": item.get("trigger", ""),
                "clipboard": item.get("clipboard", ""),
            }
        )

    device_list = list(devices.values())

    for device in device_list:
        messages = device["messages"]
        if isinstance(messages, list):
            device["messages"] = messages[-limit_per_device:]

    return device_list


def reset_clipboards() -> None:
    LOG_FILE.write_text("", encoding="utf-8")


def load_aliases() -> dict[str, str]:
    if not ALIAS_FILE.exists():
        return {}

    try:
        data = json.loads(ALIAS_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}

    if not isinstance(data, dict):
        return {}

    return {str(key): str(value) for key, value in data.items()}


def save_device_alias(uuid: str, alias: str) -> None:
    aliases = load_aliases()
    cleaned_alias = alias.strip()

    if cleaned_alias:
        aliases[uuid] = cleaned_alias
    else:
        aliases.pop(uuid, None)

    ALIAS_FILE.write_text(
        json.dumps(aliases, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
