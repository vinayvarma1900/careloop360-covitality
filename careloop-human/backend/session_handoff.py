import hashlib
import secrets
import time
from threading import Lock

from fastapi import HTTPException


class SessionHandoffStore:
    def __init__(self):
        self._codes = {}
        self._lock = Lock()
        self._ttl = 30
        self._capacity = 1000

    @staticmethod
    def _digest(code):
        return hashlib.sha256(
            code.encode("utf-8")
        ).hexdigest()

    def issue(self, token):
        now = time.monotonic()

        with self._lock:
            expired = [
                key for key, value in self._codes.items()
                if value[1] <= now
            ]

            for key in expired:
                self._codes.pop(key, None)

            if len(self._codes) >= self._capacity:
                raise HTTPException(
                    status_code=429,
                    detail="Too many pending sessions"
                )

            code = secrets.token_urlsafe(32)

            self._codes[self._digest(code)] = (
                token,
                now + self._ttl
            )

        return code

    def redeem(self, code):
        if not isinstance(code, str) or len(code) != 43:
            raise HTTPException(
                status_code=401,
                detail="Invalid session code"
            )

        with self._lock:
            entry = self._codes.pop(
                self._digest(code),
                None
            )

        if entry is None or entry[1] <= time.monotonic():
            raise HTTPException(
                status_code=401,
                detail="Invalid or expired session code"
            )

        return entry[0]


human_handoff_store = SessionHandoffStore()