"""Plays the web app's radio on the host PC with Qt Multimedia (see ``host_radio.py`` for the protocol).

Commands arrive on the backend's asyncio thread and are handed to the Qt thread through a queued signal; the
``QMediaPlayer`` is only ever touched on the Qt thread. State changes go back through the listener, which the hub
moves onto its own loop.
"""

from __future__ import annotations

import logging

from PySide6.QtCore import QObject, QUrl, Signal, Slot
from PySide6.QtMultimedia import QAudioOutput, QMediaPlayer

from forza_infotainment.host_radio import RadioCommand, RadioState, RadioStatus, StateListener

log = logging.getLogger(__name__)

_MS = QMediaPlayer.MediaStatus
_LOADING = {_MS.LoadingMedia, _MS.LoadedMedia, _MS.StalledMedia}
_PLAYING = {_MS.BufferingMedia, _MS.BufferedMedia}


class QtRadioPlayer(QObject):
    """Create on the Qt (GUI) thread, after the ``QApplication``."""

    available = True
    _command = Signal(object)  # RadioCommand, queued onto this object's (Qt) thread

    def __init__(self, parent: QObject | None = None) -> None:
        super().__init__(parent)
        self._listener: StateListener | None = None
        self._state = RadioState()
        self._output = QAudioOutput(self)
        self._player = QMediaPlayer(self)
        self._player.setAudioOutput(self._output)
        self._player.mediaStatusChanged.connect(self._on_media_status)
        self._player.errorOccurred.connect(self._on_error)
        self._command.connect(self._apply)

    # ----------------------------------------------------- any thread
    def set_state_listener(self, listener: StateListener | None) -> None:
        self._listener = listener

    def apply(self, command: RadioCommand) -> None:
        self._command.emit(command)

    # ----------------------------------------------------- Qt thread
    def shutdown(self) -> None:
        self._listener = None
        self._player.stop()

    @Slot(object)
    def _apply(self, command: RadioCommand) -> None:
        self._output.setVolume(command.volume)
        self._output.setMuted(command.muted)
        if command.url is None:
            if self._state.url is not None:
                log.info("Host radio stopped")
                self._player.stop()
                self._player.setSource(QUrl())
            self._set_state("idle", None)
        elif command.url != self._state.url or self._state.status in ("idle", "error"):
            log.info("Host radio playing %s", command.url)
            self._set_state("loading", command.url)
            self._player.setSource(QUrl(command.url))
            self._player.play()

    @Slot(QMediaPlayer.MediaStatus)
    def _on_media_status(self, status: QMediaPlayer.MediaStatus) -> None:
        if self._state.url is None or self._state.status == "error":
            return
        if status in _LOADING:
            self._set_state("loading", self._state.url)
        elif status in _PLAYING:
            self._set_state("playing", self._state.url)
        elif status in (_MS.EndOfMedia, _MS.InvalidMedia):
            # A live stream never ends on its own: the station dropped the connection.
            log.warning("Host radio stream ended (%s)", status.name)
            self._fail()

    @Slot(QMediaPlayer.Error, str)
    def _on_error(self, error: QMediaPlayer.Error, message: str) -> None:
        if error == QMediaPlayer.Error.NoError or self._state.url is None or self._state.status == "error":
            return
        log.warning("Host radio error: %s", message or error.name)
        self._fail()

    def _fail(self) -> None:
        url = self._state.url
        self._player.stop()
        self._set_state("error", url)

    def _set_state(self, status: RadioStatus, url: str | None) -> None:
        state = RadioState(status, url)
        if state == self._state:
            return
        self._state = state
        if self._listener is not None:
            self._listener(state)
