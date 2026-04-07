from pydantic import BaseModel
from fastapi import APIRouter

from app.services.clipboard_service import (
    get_device_threads,
    get_recent_clipboards,
    reset_clipboards,
    save_device_alias,
    save_clipboard_payload,
)

router = APIRouter(tags=["clipboard"])


class ClipboardUpload(BaseModel):
    uuid: str
    clipboard: str
    trigger: str
    timestamp: int


class DeviceAliasUpdate(BaseModel):
    uuid: str
    alias: str


@router.get("/health")
async def healthcheck() -> dict[str, str]:
    return {"status": "running"}


@router.post("/clipboard")
async def upload_clipboard(payload: ClipboardUpload) -> dict[str, str]:
    save_clipboard_payload(payload.model_dump())
    return {"status": "ok"}


@router.get("/clipboard-list")
async def list_clipboards() -> dict[str, list[dict[str, str]]]:
    return {"items": get_recent_clipboards()}


@router.get("/api/devices")
async def list_device_threads() -> dict[str, list[dict[str, object]]]:
    return {"items": get_device_threads()}


@router.post("/api/reset")
async def reset_device_threads() -> dict[str, str]:
    reset_clipboards()
    return {"status": "reset"}


@router.post("/api/device-alias")
async def update_device_alias(payload: DeviceAliasUpdate) -> dict[str, str]:
    save_device_alias(payload.uuid, payload.alias)
    return {"status": "ok"}
