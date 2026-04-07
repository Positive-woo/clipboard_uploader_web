# Clipboard Uploader Server

Android app can POST clipboard payload JSON to `POST /clipboard`.

## Run

```bash
uv run clipboard-uploader
```

Default bind address is `0.0.0.0:8080`.

## Endpoints

- `POST /clipboard`: receive plain UTF-8 clipboard text
- `GET /`: dashboard page
- `GET /health`: simple healthcheck
- `GET /clipboard-list`: show recent received clipboard items as JSON
- `GET /api/devices`: show grouped device conversations as JSON
- `POST /api/device-alias`: save shared alias for a device
- `POST /api/reset`: clear current saved clipboard history

## Request Body

```json
{
  "uuid": "device_android_id",
  "clipboard": "copied text",
  "trigger": "app opened",
  "timestamp": 1712345678901
}
```

## Quick Test

```bash
curl -X POST http://127.0.0.1:8080/clipboard ^
  -H "Content-Type: application/json" ^
  -d "{\"uuid\":\"device_android_id\",\"clipboard\":\"test\",\"trigger\":\"app opened\",\"timestamp\":1712345678901}"
```
