"""Entry point: parses CLI arguments and launches the GUI or headless mode."""

from __future__ import annotations

import argparse
import logging
import signal
import sys
import threading
from pathlib import Path

from forza_infotainment import APP_NAME, __version__
from forza_infotainment.config import PACKET_FORMATS, AppConfig
from forza_infotainment.logging_setup import configure_logging
from forza_infotainment.paths import default_config_path

log = logging.getLogger(__name__)


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="forza-infotainment", description=f"{APP_NAME} {__version__}")
    p.add_argument("--headless", action="store_true", help="run without the desktop UI")
    p.add_argument("--config", type=Path, default=None, help="path to config.json")
    p.add_argument("--udp-port", type=int, help="UDP port Forza sends Data Out to")
    p.add_argument("--http-port", type=int, help="port for the web app and WebSocket")
    p.add_argument("--packet-format", choices=PACKET_FORMATS, help="force a packet layout")
    p.add_argument("--web-root", type=str, help="directory with the built web app")
    p.add_argument("--no-udp", action="store_true", help="headless: do not start the UDP listener")
    p.add_argument("--log-level", choices=("DEBUG", "INFO", "WARNING", "ERROR"))
    p.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    return p


def load_config(args: argparse.Namespace) -> tuple[AppConfig, Path]:
    path = args.config or default_config_path()
    cfg = AppConfig.load(path)
    if args.udp_port is not None:
        cfg.udp_port = args.udp_port
    if args.http_port is not None:
        cfg.http_port = args.http_port
    if args.packet_format:
        cfg.packet_format = args.packet_format
    if args.web_root:
        cfg.web_root = args.web_root
    if args.log_level:
        cfg.log_level = args.log_level
    cfg.validate()
    return cfg, path


def run_headless(cfg: AppConfig, start_udp: bool) -> int:
    from forza_infotainment.backend import Backend
    from forza_infotainment.netinfo import lan_ips

    backend = Backend(cfg)
    backend.start()
    if start_udp and not cfg.udp_autostart:
        try:
            backend.start_udp().result(10)
        except OSError:
            pass

    snap = backend.snapshot()
    if not snap.http_running:
        log.error("Web server failed to start: %s", snap.http_error)
        backend.shutdown()
        return 1
    print(f"\n{APP_NAME} {__version__} running (Ctrl+C to quit)")
    print(f"  Local:     http://localhost:{snap.http_port}")
    for ip in lan_ips():
        print(f"  Network:   http://{ip}:{snap.http_port}")
    print(f"  WebSocket: ws://<host>:{snap.http_port}{snap.ws_path}")
    print(f"  UDP:       {'listening on port ' + str(snap.udp_port) if snap.udp_running else 'stopped'}\n")

    stop = threading.Event()
    signal.signal(signal.SIGINT, lambda *_: stop.set())
    if hasattr(signal, "SIGTERM"):
        signal.signal(signal.SIGTERM, lambda *_: stop.set())
    while not stop.wait(0.5):
        pass
    backend.shutdown()
    return 0


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        cfg, cfg_path = load_config(args)
    except ValueError as exc:
        print(f"Invalid configuration: {exc}", file=sys.stderr)
        return 2
    configure_logging(cfg.log_level)
    log.info("%s %s starting (config: %s)", APP_NAME, __version__, cfg_path)

    if args.headless:
        return run_headless(cfg, start_udp=not args.no_udp)

    from forza_infotainment.ui import run_gui

    return run_gui(cfg, cfg_path)
