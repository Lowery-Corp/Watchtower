import asyncio
import io
import wave
import numpy as np
from fastapi import APIRouter, Depends, HTTPException, File, UploadFile

from auth.dependencies import get_current_user
from schemas.user import AuthorizedUser
from core.dependencies import ml_models

router = APIRouter()
MAX_AUDIO_BYTES = 2_000_000
MAX_AUDIO_SECONDS = 60
SAMPLE_RATE = 16_000
_transcription_slots = asyncio.Semaphore(1)


def _validate_wave(audio_bytes: bytes) -> None:
    try:
        with wave.open(io.BytesIO(audio_bytes), "rb") as wav:
            valid = (
                wav.getnchannels() == 1
                and wav.getsampwidth() == 2
                and wav.getframerate() == SAMPLE_RATE
                and wav.getcomptype() == "NONE"
                and 0 < wav.getnframes() <= SAMPLE_RATE * MAX_AUDIO_SECONDS
                and len(wav.readframes(wav.getnframes())) == wav.getnframes() * 2
            )
    except (EOFError, OSError, wave.Error) as exc:
        raise HTTPException(status_code=400, detail="Invalid WAV audio") from exc
    if not valid:
        raise HTTPException(status_code=400, detail="Expected mono 16 kHz 16-bit PCM WAV under 60 seconds")

def _run_transcription(audio_bytes: bytes) -> str:
    # Decode 16kHz 16-bit PCM WAV directly into a float32 NumPy array (bypasses PyAV)
    with wave.open(io.BytesIO(audio_bytes), "rb") as wf:
        frames = wf.readframes(wf.getnframes())
        audio_np = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0

    segments, _ = ml_models["whisper"].transcribe(
        audio_np,
        beam_size=5,
        vad_filter=True,  # Skips silence for faster inference & fewer hallucinations
    )
    return " ".join(segment.text.strip() for segment in segments)


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    current_user: AuthorizedUser = Depends(get_current_user),
) -> dict[str, str]:
    if not current_user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    try:
        audio_bytes = await file.read(MAX_AUDIO_BYTES + 1)
    finally:
        await file.close()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio file")
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file is too large")
    _validate_wave(audio_bytes)

    try:
        await asyncio.wait_for(_transcription_slots.acquire(), timeout=2)
    except TimeoutError as exc:
        raise HTTPException(status_code=429, detail="Transcription is busy") from exc
    try:
        text = await asyncio.to_thread(_run_transcription, audio_bytes)
    finally:
        _transcription_slots.release()

    # -> Next step: forward `text` to your Hermes agent and stream the reply back
    return {"text": text}
