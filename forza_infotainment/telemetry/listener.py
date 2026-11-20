"""Asyncio UDP listener receiving Forza Data Out packets."""

from __future__ import annotations

import asyncio
import logging
import time
from collections import deque
from dataclasses import dataclass, field
from typing import Any, Callable

from forza_infotainment.telemetry.packet import PacketError, decode

log = logging.getLogger(__name__)

TelemetrySink = Callable[[dict[str, Any]], None]

# Consider the stream "live" when a packet arrived within this many seconds.
RECEIVING_TIMEOUT_S = 2.0


@dataclass
class ListenerStats:
    running: bool = False
    host: str = ""
    port: int = 0
    packets: int = 0
    invalid_packets: int = 0
    bytes: int = 0
    last_packet_at: float = 0.0  # time.monotonic()
    last_sender: str = ""
    last_format: str = ""
    last_size: int = 0
    last_error: str = ""
    _recent: deque[float] = field(default_factory=lambda: deque(maxlen=1024), repr=False)

    def packets_per_second(self, now: float | None = None) -> float:
        # Read-only (copy) so it is safe to call from another thread.
        now = time.monotonic() if now is None else now
        return float(sum(1 for t in list(self._recent) if now - t <= 1.0))

    def receiving(self, now: float | None = None) -> bool:
        now = time.monotonic() if now is None else now
        return self.running and self.last_packet_at > 0 and now - self.last_packet_at < RECEIVING_TIMEOUT_S


class _Protocol(asyncio.DatagramProtocol):
    def __init__(self, owner: "TelemetryListener") -> None:
        self._owner = owner

    def datagram_received(self, data: bytes, addr: tuple[str, int]) -> None:
        self._owner._on_datagram(data, addr)

    def error_received(self, exc: Exception) -> None:
        # On Windows, ICMP "port unreachable" surfaces here; it is harmless.
        log.debug("UDP error received: %s", exc)


class TelemetryListener:
    """Binds a UDP socket and forwards decoded packets to *sink*.

    Must be started/stopped from the event loop thread.
    """

    def __init__(self, sink: TelemetrySink, packet_format: str = "auto") -> None:
        self._sink = sink
        self.packet_format = packet_format
        self._transport: asyncio.DatagramTransport | None = None
        self.stats = ListenerStats()
        self._warned_sizes: set[int] = set()

    @property
    def running(self) -> bool:
        return self._transport is not None

    async def start(self, host: str, port: int) -> None:
        if self._transport is not None:
            await self.stop()
        loop = asyncio.get_running_loop()
        try:
            transport, _ = await loop.create_datagram_endpoint(
                lambda: _Protocol(self), local_addr=(host, port)
            )
        except OSError as exc:
            self.stats.last_error = f"Cannot bind UDP {host}:{port} - {exc.strerror or exc}"
            log.error(self.stats.last_error)
            raise
        self._transport = transport  # type: ignore[assignment]
        self.stats = ListenerStats(running=True, host=host, port=port)
        log.info("UDP telemetry listener started on %s:%s", host, port)

    async def stop(self) -> None:
        if self._transport is None:
            return
        self._transport.close()
        self._transport = None
        self.stats.running = False
        log.info("UDP telemetry listener stopped")

    # ---------------------------------------------------------------- internals
    def _on_datagram(self, data: bytes, addr: tuple[str, int]) -> None:
        now = time.monotonic()
        st = self.stats
        st.bytes += len(data)
        st.last_sender = f"{addr[0]}:{addr[1]}"
        try:
            packet = decode(data, self.packet_format)
        except PacketError as exc:
            st.invalid_packets += 1
            st.last_error = str(exc)
            if len(data) not in self._warned_sizes:
                self._warned_sizes.add(len(data))
                log.warning("Dropping packet from %s: %s", st.last_sender, exc)
            return

        if packet["format"] == "fh_dash" and len(data) != 324 and len(data) not in self._warned_sizes:
            self._warned_sizes.add(len(data))
            log.warning(
                "Unknown packet size %d B - decoding with the Horizon layout. "
                "Set packet_format in the config if values look wrong.",
                len(data),
            )

        st.packets += 1
        st.last_packet_at = now
        st._recent.append(now)
        st.last_format = packet["format"]
        st.last_size = len(data)
        try:
            self._sink(packet)
        except Exception:  # never let a consumer kill the listener
            log.exception("Telemetry sink failed")
