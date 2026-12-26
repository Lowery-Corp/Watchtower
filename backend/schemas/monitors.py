from pydantic import BaseModel, field_validator

from services.monitor_security import validate_monitor_url


class CreateMonitorRequest(BaseModel):
    tag: str
    url: str
    name: str
    description: str | None = None

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str) -> str:
        return validate_monitor_url(value)


class UpdateMonitorRequest(BaseModel):
    tag: str | None = None
    url: str | None = None
    name: str | None = None
    description: str | None = None

    @field_validator("url")
    @classmethod
    def validate_url(cls, value: str | None) -> str | None:
        return validate_monitor_url(value) if value is not None else value


class MonitorStatusHistoryEntry(BaseModel):
    status: bool
    timestamp: float


class GetMonitorResponse(BaseModel):
    id: str
    tag: str
    url: str
    name: str
    description: str | None = None
    status: bool | None = None
    status_history: list[MonitorStatusHistoryEntry] | None = None
