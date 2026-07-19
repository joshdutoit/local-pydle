from __future__ import annotations

import json
from datetime import date
from typing import Any
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from pydle_local.models import DailyPuzzle


class PydleApiError(RuntimeError):
    """Raised when the remote Pydle API cannot be read."""


class PydlePuzzleApi:
    def __init__(
        self,
        base_url: str = "https://gud1a8um3m.execute-api.eu-west-1.amazonaws.com/prod/daily",
        timeout: float = 10.0,
        user_agent: str = "pydle-local/0.1.0",
    ) -> None:
        self._base_url = base_url
        self._timeout = timeout
        self._user_agent = user_agent

    def fetch(self, for_date: date) -> DailyPuzzle:
        query = urlencode({"date": for_date.isoformat()})
        request = Request(
            f"{self._base_url}?{query}",
            headers={
                "Accept": "application/json",
                "User-Agent": self._user_agent,
            },
        )
        try:
            with urlopen(request, timeout=self._timeout) as response:
                content_type = response.headers.get("Content-Type", "")
                if "application/json" not in content_type:
                    raise PydleApiError(f"Unexpected content type: {content_type}")
                payload = json.load(response)
        except PydleApiError:
            raise
        except Exception as exc:  # pragma: no cover - exercised by integration usage
            raise PydleApiError(f"Failed to fetch puzzle for {for_date.isoformat()}") from exc
        return DailyPuzzle.from_api_payload(_coerce_payload(payload))


class NoOpAttemptReporter:
    def report_attempt(self, code: str, day_key: str, attempt: int) -> None:
        _ = (code, day_key, attempt)


class PydleAttemptReporter:
    def __init__(
        self,
        endpoint: str = "https://le6zsa4yi6ds3lpzsjjtgulw3m0ppocy.lambda-url.eu-west-1.on.aws/",
        timeout: float = 5.0,
        uid_factory: callable[[], str] | None = None,
        user_agent: str = "pydle-local/0.1.0",
    ) -> None:
        self._endpoint = endpoint
        self._timeout = timeout
        self._uid_factory = uid_factory
        self._user_agent = user_agent

    def report_attempt(self, code: str, day_key: str, attempt: int) -> None:
        payload = json.dumps(
            {
                "code": code,
                "dayKey": day_key,
                "attempt": attempt,
                "uid": self._uid_factory() if self._uid_factory else "local-player",
            }
        ).encode("utf-8")
        request = Request(
            self._endpoint,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Accept": "application/json",
                "User-Agent": self._user_agent,
            },
            method="POST",
        )
        try:
            with urlopen(request, timeout=self._timeout):
                return
        except Exception:
            return


def _coerce_payload(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict):
        raise PydleApiError("Puzzle payload was not a JSON object")
    return payload

