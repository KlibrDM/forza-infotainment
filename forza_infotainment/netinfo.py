"""Discovery of the addresses other devices can use to reach this PC."""

from __future__ import annotations

import ipaddress
import socket


def _is_usable_lan(addr: str) -> bool:
    try:
        ip = ipaddress.ip_address(addr)
    except ValueError:
        return False
    return ip.version == 4 and not (ip.is_loopback or ip.is_link_local or ip.is_unspecified or ip.is_multicast)


def primary_lan_ip() -> str | None:
    """IP of the interface that holds the default route.

    Connecting a UDP socket only selects a route; no packet is sent.
    """
    for probe in ("10.255.255.255", "192.168.255.255", "8.8.8.8"):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.connect((probe, 9))
                addr = s.getsockname()[0]
                if _is_usable_lan(addr):
                    return addr
        except OSError:
            continue
    return None


def lan_ips() -> list[str]:
    """All usable IPv4 LAN addresses, primary first."""
    found: list[str] = []
    primary = primary_lan_ip()
    if primary:
        found.append(primary)
    try:
        infos = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
    except OSError:
        infos = []
    for info in infos:
        addr = str(info[4][0])
        if _is_usable_lan(addr) and addr not in found:
            found.append(addr)
    return found


def hostname() -> str:
    try:
        return socket.gethostname()
    except OSError:
        return "localhost"


def display_host(host: str) -> str:
    """Host to show in a URL for a server bound to *host*."""
    return "localhost" if host in ("0.0.0.0", "", "::") else host
