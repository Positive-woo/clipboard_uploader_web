import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import uvicorn

from app.api.clipboard import router as clipboard_router

HOST = "0.0.0.0"
PORT = 8080
BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"


class IgnoreDevicesAccessLogFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        message = record.getMessage()
        return "/api/devices" not in message


def configure_logging() -> None:
    access_logger = logging.getLogger("uvicorn.access")
    has_filter = any(
        isinstance(log_filter, IgnoreDevicesAccessLogFilter)
        for log_filter in access_logger.filters
    )
    if not has_filter:
        access_logger.addFilter(IgnoreDevicesAccessLogFilter())


def create_app() -> FastAPI:
    app = FastAPI(title="Clipboard Uploader Server")
    app.include_router(clipboard_router)
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR / "static"), name="static")

    @app.get("/", include_in_schema=False)
    async def index() -> FileResponse:
        return FileResponse(FRONTEND_DIR / "index.html")

    return app


app = create_app()


def main() -> None:
    configure_logging()
    uvicorn.run("main:app", host=HOST, port=PORT, reload=False)


if __name__ == "__main__":
    main()
