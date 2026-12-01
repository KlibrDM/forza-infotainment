"""Simulated key presses, relayed from the web app (used by its auto gearbox).

The web app decides *when* to press a key; this module only presses it. On Windows the
press goes through ``SendInput`` with hardware scan codes, which games read more reliably
than virtual-key events. Other platforms get a no-op presser that reports itself unavailable.

Only single letters and digits are accepted: any LAN client that can reach ``/ws`` can ask
for a key press, so Enter, modifiers and other control keys are never relayed.
"""

from __future__ import annotations

import asyncio
import logging
import sys
from typing import Protocol

log = logging.getLogger(__name__)

ALLOWED_KEYS = frozenset("abcdefghijklmnopqrstuvwxyz0123456789")
# Games poll input once per frame; a key that goes down and up within one frame can be missed.
PRESS_HOLD_S = 0.05


def normalize_key(key: object) -> str | None:
    """The key in canonical form (lower case), or ``None`` if it may not be relayed."""
    if not isinstance(key, str) or len(key) != 1:
        return None
    key = key.lower()
    return key if key in ALLOWED_KEYS else None


class KeyPresser(Protocol):
    @property
    def available(self) -> bool: ...

    async def press(self, key: str) -> None:
        """Press and release ``key`` (already normalised)."""


class NullKeyboard:
    """Used where key simulation isn't supported; logs once and drops presses."""

    available = False

    def __init__(self) -> None:
        self._warned = False

    async def press(self, key: str) -> None:
        if not self._warned:
            self._warned = True
            log.warning("Key press requested, but key simulation is only supported on Windows")


class WindowsKeyboard:
    """Presses keys with ``SendInput`` scan codes."""

    available = True

    def __init__(self) -> None:
        import ctypes
        from ctypes import wintypes

        ulong_ptr = ctypes.c_size_t

        class KEYBDINPUT(ctypes.Structure):
            _fields_ = [
                ("wVk", wintypes.WORD),
                ("wScan", wintypes.WORD),
                ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD),
                ("dwExtraInfo", ulong_ptr),
            ]

        class MOUSEINPUT(ctypes.Structure):  # only needed so the union has its real size
            _fields_ = [
                ("dx", wintypes.LONG),
                ("dy", wintypes.LONG),
                ("mouseData", wintypes.DWORD),
                ("dwFlags", wintypes.DWORD),
                ("time", wintypes.DWORD),
                ("dwExtraInfo", ulong_ptr),
            ]

        class _INPUTUNION(ctypes.Union):
            _fields_ = [("ki", KEYBDINPUT), ("mi", MOUSEINPUT)]

        class INPUT(ctypes.Structure):
            _fields_ = [("type", wintypes.DWORD), ("u", _INPUTUNION)]

        self._ctypes = ctypes
        self._INPUT = INPUT
        self._KEYBDINPUT = KEYBDINPUT
        self._user32 = ctypes.WinDLL("user32", use_last_error=True)
        self._user32.SendInput.argtypes = (wintypes.UINT, ctypes.POINTER(INPUT), ctypes.c_int)
        self._user32.SendInput.restype = wintypes.UINT
        self._user32.MapVirtualKeyW.argtypes = (wintypes.UINT, wintypes.UINT)
        self._user32.MapVirtualKeyW.restype = wintypes.UINT

    def _send(self, scan: int, key_up: bool) -> None:
        keyeventf_scancode, keyeventf_keyup, input_keyboard = 0x0008, 0x0002, 1
        flags = keyeventf_scancode | (keyeventf_keyup if key_up else 0)
        event = self._INPUT(type=input_keyboard)
        event.u.ki = self._KEYBDINPUT(wVk=0, wScan=scan, dwFlags=flags, time=0, dwExtraInfo=0)
        sent = self._user32.SendInput(1, self._ctypes.byref(event), self._ctypes.sizeof(self._INPUT))
        if sent != 1:
            # Typically UIPI: Windows blocks input into a window running with higher privileges.
            log.warning("SendInput failed (error %d)", self._ctypes.get_last_error())

    async def press(self, key: str) -> None:
        vk = ord(key.upper())  # virtual-key codes of A-Z / 0-9 equal their ASCII upper case
        scan = self._user32.MapVirtualKeyW(vk, 0)  # MAPVK_VK_TO_VSC
        if not scan:
            log.warning("No scan code for key %r", key)
            return
        self._send(scan, key_up=False)
        try:
            await asyncio.sleep(PRESS_HOLD_S)
        finally:
            self._send(scan, key_up=True)  # never leave a key stuck down


def default_keyboard() -> KeyPresser:
    if sys.platform == "win32":
        try:
            return WindowsKeyboard()
        except (OSError, AttributeError):
            log.exception("Key simulation unavailable")
    return NullKeyboard()
