"""Pydantic request/response models for the detection API."""
from typing import Optional
from pydantic import BaseModel, Field


class DetectRequest(BaseModel):
    # Base64 data URL (data:image/jpeg;base64,...) or raw base64 string.
    image: str = Field(..., description="Base64 data URL or raw base64 of the frame")
    conf: Optional[float] = Field(None, description="Optional confidence override")
    session_id: Optional[str] = Field(None, description="Inspection session id for logging")


class Detection(BaseModel):
    cls: str = Field(..., description="Detected COCO class name")
    requirement_key: Optional[str] = Field(None, description="Mapped DCI requirement key")
    score: float
    # bbox in source-image pixels: [x, y, width, height] (top-left origin)
    bbox: list[float]


class ChecklistItem(BaseModel):
    requirement_key: str
    label: str
    required_min: int
    detected_count: int
    satisfied: bool
    critical: bool


class DetectResponse(BaseModel):
    backend: str
    image_width: int
    image_height: int
    detections: list[Detection]
    counts: dict[str, int]
    checklist: list[ChecklistItem]
    score: int
    verdict: str
    weighted_got: int
    weighted_total: int


class ScoreRequest(BaseModel):
    counts: dict[str, int]


class ScoreResponse(BaseModel):
    score: int
    verdict: str
    weighted_got: int
    weighted_total: int
    checklist: list[ChecklistItem]
