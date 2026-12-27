import io
import unittest
import wave
from unittest.mock import AsyncMock, patch
from uuid import UUID

import httpx
from fastapi import FastAPI

from api.v1.endpoints import whispr
from auth.dependencies import get_current_user
from schemas.user import AuthorizedUser


def wav_bytes(*, channels=1, sample_rate=16000, sample_width=2, frames=1600):
    output = io.BytesIO()
    with wave.open(output, "wb") as wav:
        wav.setnchannels(channels)
        wav.setsampwidth(sample_width)
        wav.setframerate(sample_rate)
        wav.writeframes(b"\0" * frames * channels * sample_width)
    return output.getvalue()


class TranscriptionTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = FastAPI()
        self.app.include_router(whispr.router, prefix="/api/v1/whispr")

        async def test_user():
            return AuthorizedUser(id=UUID("11111111-1111-4111-8111-111111111111"), username="test@example.com")

        self.app.dependency_overrides[get_current_user] = test_user
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def upload(self, contents):
        return await self.client.post("/api/v1/whispr/transcribe", files={"file": ("sample.wav", contents, "audio/wav")})

    async def test_valid_audio_reaches_transcriber(self):
        with patch.object(whispr, "_run_transcription", return_value="hello") as transcribe, patch.object(
            whispr.asyncio, "to_thread", AsyncMock(side_effect=lambda fn, *args: fn(*args))
        ):
            response = await self.upload(wav_bytes())
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"text": "hello"})
        transcribe.assert_called_once()

    async def test_rejects_oversized_and_malformed_audio(self):
        with patch.object(whispr, "MAX_AUDIO_BYTES", 1000), patch.object(whispr, "_run_transcription") as transcribe:
            response = await self.upload(b"x" * 1001)
        self.assertEqual(response.status_code, 413)
        transcribe.assert_not_called()

        for contents, expected in [
            (b"not a wave", 400),
            (wav_bytes(channels=2), 400),
            (wav_bytes(sample_rate=8000), 400),
            (wav_bytes()[:-10], 400),
        ]:
            with self.subTest(expected=expected, size=len(contents)):
                with patch.object(whispr, "_run_transcription") as transcribe:
                    response = await self.upload(contents)
                self.assertEqual(response.status_code, expected)
                transcribe.assert_not_called()
