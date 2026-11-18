"""HTTP server: serves the built React app, the WebSocket endpoint and a small JSON API."""

from __future__ import annotations

import logging
import mimetypes
from pathlib import Path
from typing import Any, Callable

from aiohttp import web

from forza_infotainment.server.hub import TelemetryHub

log = logging.getLogger(__name__)

# Explicit types for static files: the OS MIME database (notably on Windows, which
# aiohttp relies on) may not know modern web formats such as WebP/AVIF.
_MIME = mimetypes.MimeTypes()
for _ext, _type in {
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".svg": "image/svg+xml",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".woff2": "font/woff2",
    ".wasm": "application/wasm",
}.items():
    _MIME.add_type(_type, _ext)


def _content_type(path: Path) -> str:
    return _MIME.guess_type(path.name)[0] or "application/octet-stream"

PLACEHOLDER_HTML = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Forza Infotainment</title>
<style>
 body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f1115;color:#e6e8ee;
      font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
 main{max-width:560px;padding:32px;border:1px solid #262a33;border-radius:16px;background:#161922}
 code{background:#0b0d11;padding:2px 6px;border-radius:6px;color:#ffb547}
 pre{background:#0b0d11;padding:12px 16px;border-radius:10px;overflow:auto}
</style></head><body><main>
<h1>Web app not built yet</h1>
<p>The server is running, but no web build was found (expected <code>web/dist</code>).</p>
<p>Build the React app, then reload this page:</p>
<pre>cd web
npm install
npm run build</pre>
<p>Live telemetry is already available on the WebSocket at <code>__WS__</code>.</p>
</main></body></html>"""

NO_CACHE = {"Cache-Control": "no-cache"}
LONG_CACHE = {"Cache-Control": "public, max-age=31536000, immutable"}


@web.middleware
async def _security_headers(request: web.Request, handler: Callable[..., Any]) -> web.StreamResponse:
    response = await handler(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


class WebServer:
    """aiohttp application bound to ``host:port``."""

    def __init__(
        self,
        hub: TelemetryHub,
        web_root: Path,
        status_provider: Callable[[], dict[str, Any]],
        ws_path: str = "/ws",
    ) -> None:
        self.hub = hub
        self.web_root = web_root
        self.ws_path = ws_path
        self._status_provider = status_provider
        self._runner: web.AppRunner | None = None
        self.host = ""
        self.port = 0
        self.last_error = ""

    @property
    def running(self) -> bool:
        return self._runner is not None

    def has_build(self) -> bool:
        return (self.web_root / "index.html").is_file()

    # ------------------------------------------------------------- lifecycle
    def _make_app(self) -> web.Application:
        app = web.Application(middlewares=[_security_headers])
        app.router.add_get(self.ws_path, self.hub.handle)
        app.router.add_get("/api/status", self._api_status)
        app.router.add_get("/api/health", self._api_health)
        app.router.add_get("/{tail:.*}", self._static)
        return app

    async def start(self, host: str, port: int) -> None:
        if self._runner is not None:
            await self.stop()
        runner = web.AppRunner(self._make_app(), access_log=None, handle_signals=False, shutdown_timeout=2.0)
        await runner.setup()
        site = web.TCPSite(runner, host, port)
        try:
            await site.start()
        except OSError as exc:
            await runner.cleanup()
            self.last_error = f"Cannot bind HTTP {host}:{port} - {exc.strerror or exc}"
            log.error(self.last_error)
            raise
        self._runner = runner
        self.host, self.port, self.last_error = host, port, ""
        self.hub.start()
        if not self.has_build():
            log.warning("No web build found at %s - serving placeholder page", self.web_root)
        log.info("Web server listening on http://%s:%s (WebSocket %s)", host, port, self.ws_path)

    async def stop(self) -> None:
        if self._runner is None:
            return
        await self.hub.stop()
        await self._runner.cleanup()
        self._runner = None
        log.info("Web server stopped")

    # -------------------------------------------------------------- handlers
    async def _api_status(self, request: web.Request) -> web.Response:
        # Same-origin only (no CORS): other websites open in a LAN browser must not read host details.
        return web.json_response(self._status_provider(), headers=NO_CACHE)

    async def _api_health(self, request: web.Request) -> web.Response:
        return web.json_response({"ok": True}, headers=NO_CACHE)

    async def _static(self, request: web.Request) -> web.StreamResponse:
        if request.method not in ("GET", "HEAD"):
            raise web.HTTPMethodNotAllowed(request.method, ["GET", "HEAD"])

        root = self.web_root.resolve()
        index = root / "index.html"
        if not index.is_file():
            ws_url = f"ws://{request.host}{self.ws_path}"
            # Never echo local filesystem paths to network clients.
            html = PLACEHOLDER_HTML.replace("__WS__", ws_url)
            return web.Response(text=html, content_type="text/html", headers=NO_CACHE)

        rel = request.match_info.get("tail", "")
        if rel:
            candidate = (root / rel).resolve()
            # Reject path traversal outside the web root.
            if not candidate.is_relative_to(root):
                raise web.HTTPNotFound()
            if candidate.is_file():
                # Vite emits content-hashed files under /assets -> cache aggressively.
                cache = LONG_CACHE if candidate.parent.name == "assets" else NO_CACHE
                return web.FileResponse(candidate, headers={**cache, "Content-Type": _content_type(candidate)})
            if "." in Path(rel).name:
                raise web.HTTPNotFound()  # missing asset, not a client-side route
        # SPA fallback: unknown routes render the app shell.
        return web.FileResponse(index, headers=NO_CACHE)
