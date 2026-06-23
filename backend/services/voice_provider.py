"""
Unified STT/TTS routing — local first (faster-whisper + kokoro-onnx), then cloud fallbacks.

All application code should call VoiceProvider for speech_to_text / text_to_speech
instead of SarvamService or Groq directly.
"""

from __future__ import annotations

import base64
import logging
import os

logger = logging.getLogger(__name__)

# Comma-separated fallbacks after local: sarvam, groq
_STT_FALLBACKS = [
    p.strip().lower()
    for p in os.getenv("VOICE_STT_FALLBACK", "sarvam,groq").split(",")
    if p.strip()
]
_TTS_FALLBACKS = [
    p.strip().lower()
    for p in os.getenv("VOICE_TTS_FALLBACK", "sarvam").split(",")
    if p.strip()
]
_USE_LOCAL_FIRST = os.getenv("VOICE_PREFER_LOCAL", "true").lower() in ("1", "true", "yes")


class VoiceProvider:
    """STT/TTS with offline-first policy."""

    def __init__(self):
        from services.local_voice_service import LocalVoiceService

        self.local = LocalVoiceService()
        self._sarvam = None
        self._groq_stt = None

    def _sarvam_service(self):
        if self._sarvam is None:
            from services.sarvam_service import SarvamService
            self._sarvam = SarvamService()
        return self._sarvam

    def _groq_stt_service(self):
        if self._groq_stt is None:
            from services.speech_to_text import SpeechToTextRecorder
            self._groq_stt = SpeechToTextRecorder()
        return self._groq_stt

    def capabilities(self) -> dict:
        sarvam_ok = False
        try:
            sarvam_ok = self._sarvam_service().is_available()
        except Exception:
            pass
        return {
            "stt_local": self.local.stt_available,
            "tts_local": self.local.tts_available,
            "stt_sarvam": sarvam_ok,
            "prefer_local": _USE_LOCAL_FIRST,
            "stt_fallbacks": _STT_FALLBACKS,
            "tts_fallbacks": _TTS_FALLBACKS,
        }

    def speech_to_text(self, audio_file_path: str, language_code: str = "en") -> dict:
        """
        Transcribe audio. Returns { transcript, language_code } or { transcript: '', error }.
        Order: faster-whisper → Sarvam (if configured) → Groq Whisper.
        """
        from services.audio_utils import prepare_audio_for_stt

        stt_path = audio_file_path
        temp_wav = None
        try:
            try:
                stt_path, temp_wav = prepare_audio_for_stt(audio_file_path)
            except Exception as e:
                logger.warning("Audio normalize for STT failed: %s", e)
                return {
                    "transcript": "",
                    "language_code": language_code,
                    "error": str(e),
                }

            if _USE_LOCAL_FIRST and self.local.stt_available:
                result = self.local.speech_to_text(stt_path, language_code)
                if result and result.get("transcript"):
                    logger.info("STT via faster-whisper")
                    return result

            for provider in _STT_FALLBACKS:
                if provider == "sarvam":
                    sarvam = self._sarvam_service()
                    if sarvam.is_available():
                        result = sarvam.speech_to_text(stt_path, language_code)
                        if result and result.get("transcript"):
                            logger.info("STT via Sarvam (fallback)")
                            return result
                elif provider == "groq":
                    try:
                        text = self._groq_stt_service().transcribe_audio_file(
                            stt_path, language_code=language_code
                        )
                        if text:
                            logger.info("STT via Groq Whisper (fallback)")
                            return {"transcript": text, "language_code": language_code}
                    except Exception as e:
                        logger.warning("Groq STT fallback failed: %s", e)

            return {"transcript": "", "language_code": language_code, "error": "Transcription failed"}
        finally:
            if temp_wav and os.path.isfile(temp_wav):
                try:
                    os.remove(temp_wav)
                except OSError:
                    pass

    def text_to_speech(self, text: str, language_code: str = "en") -> str | None:
        """
        Synthesize speech to a file path (WAV/OGG depending on backend).
        Order: kokoro-onnx → Sarvam.
        """
        if _USE_LOCAL_FIRST and self.local.tts_available:
            path = self.local.text_to_speech(text, language_code)
            if path:
                logger.info("TTS via kokoro-onnx")
                return path

        for provider in _TTS_FALLBACKS:
            if provider == "sarvam":
                sarvam = self._sarvam_service()
                if sarvam.is_available():
                    path = sarvam.text_to_speech(text, language_code=language_code)
                    if path:
                        logger.info("TTS via Sarvam (fallback)")
                        return path

        logger.warning("TTS failed — no provider available")
        return None

    def text_to_speech_raw(self, text: str, language_code: str = "en") -> str | None:
        """
        Return base64-encoded audio for streaming (e.g. Twilio).
        Local: WAV base64; Sarvam: API base64 response.
        """
        if _USE_LOCAL_FIRST and self.local.tts_available:
            path = self.local.text_to_speech(text, language_code)
            if path and os.path.isfile(path):
                try:
                    with open(path, "rb") as f:
                        return base64.b64encode(f.read()).decode("ascii")
                except OSError as e:
                    logger.warning("Could not read local TTS file: %s", e)

        for provider in _TTS_FALLBACKS:
            if provider == "sarvam":
                sarvam = self._sarvam_service()
                if sarvam.is_available():
                    return sarvam.text_to_speech_raw(text, language_code=language_code)

        return None


_provider: VoiceProvider | None = None


def get_voice_provider() -> VoiceProvider:
    global _provider
    if _provider is None:
        _provider = VoiceProvider()
    return _provider
