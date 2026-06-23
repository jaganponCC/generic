# local_voice_service.py — 100% offline STT (faster-whisper) + TTS (kokoro-onnx)

import os
import uuid
from datetime import datetime

from logger_config import logger

try:
    import numpy as np
except ImportError:
    np = None

try:
    import soundfile as sf
except ImportError:
    sf = None
    logger.warning("soundfile not installed. Local TTS file output disabled.")

try:
    import sounddevice as sd
except (ImportError, OSError) as _sd_err:
    sd = None
    if 'PortAudio' in str(_sd_err):
        logger.info(
            "sounddevice disabled (PortAudio not installed). "
            "Browser-upload STT/TTS is unaffected; only server-side mic capture is skipped."
        )

try:
    from faster_whisper import WhisperModel
except ImportError:
    WhisperModel = None
    logger.warning("faster-whisper not installed. Local STT disabled.")

try:
    from kokoro_onnx import Kokoro
except ImportError:
    Kokoro = None
    logger.warning("kokoro-onnx not installed. Local TTS disabled.")

_BACKEND_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_DEFAULT_VOICE_DIR = os.path.join(_BACKEND_ROOT, "models", "voice")

WHISPER_MODEL = os.getenv("LOCAL_WHISPER_MODEL", "base")
WHISPER_DEVICE = os.getenv("LOCAL_WHISPER_DEVICE", "cpu")
WHISPER_COMPUTE = os.getenv("LOCAL_WHISPER_COMPUTE_TYPE", "int8")

def _resolve_kokoro_paths():
    """Prefer kokoro-onnx v1.0 assets; fall back to v0.19 + voices.json."""
    env_model = os.getenv("LOCAL_KOKORO_MODEL")
    env_voices = os.getenv("LOCAL_KOKORO_VOICES")
    if env_model and env_voices:
        return env_model, env_voices
    v1 = (
        os.path.join(_DEFAULT_VOICE_DIR, "kokoro-v1.0.onnx"),
        os.path.join(_DEFAULT_VOICE_DIR, "voices-v1.0.bin"),
    )
    if os.path.isfile(v1[0]) and os.path.isfile(v1[1]):
        return v1
    v0 = (
        os.path.join(_DEFAULT_VOICE_DIR, "kokoro-v0_19.onnx"),
        os.path.join(_DEFAULT_VOICE_DIR, "voices.json"),
    )
    return v0


KOKORO_MODEL, KOKORO_VOICES = _resolve_kokoro_paths()
KOKORO_VOICE = os.getenv("LOCAL_KOKORO_VOICE", "af_sarah")
KOKORO_SPEED = float(os.getenv("LOCAL_KOKORO_SPEED", "1.0"))

# Map app language codes to Kokoro lang hints
KOKORO_LANG_MAP = {
    "en": "en-us",
    "hi": "en-us",
    "te": "en-us",
    "kn": "en-us",
    "ta": "en-us",
    "ur": "en-us",
}


class LocalVoiceService:
    """
    Offline STT via faster-whisper and TTS via kokoro-onnx.
    No cloud APIs. Models load lazily.
    """

    def __init__(self):
        self.stt_model = None
        self.tts_engine = None

        self.stt_available = WhisperModel is not None
        self.tts_available = (
            Kokoro is not None
            and sf is not None
            and os.path.isfile(KOKORO_MODEL)
            and os.path.isfile(KOKORO_VOICES)
        )

        if self.stt_available:
            logger.info(
                "LocalVoiceService STT: faster-whisper model=%s device=%s compute=%s",
                WHISPER_MODEL,
                WHISPER_DEVICE,
                WHISPER_COMPUTE,
            )
        else:
            logger.warning("Local STT unavailable (install faster-whisper)")

        if Kokoro is None or sf is None:
            logger.warning("Local TTS unavailable (install kokoro-onnx soundfile)")
        elif not self.tts_available:
            logger.warning(
                "Local TTS model files missing. Place kokoro-v1.0.onnx + voices-v1.0.bin in %s (see README)",
                _DEFAULT_VOICE_DIR,
            )
        else:
            logger.info("LocalVoiceService TTS: kokoro-onnx at %s", KOKORO_MODEL)

    # ─── STT ─────────────────────────────────────────────────────────────

    def _get_stt_model(self):
        if not self.stt_available:
            return None
        if self.stt_model is None:
            logger.info("Loading faster-whisper '%s'...", WHISPER_MODEL)
            self.stt_model = WhisperModel(
                WHISPER_MODEL,
                device=WHISPER_DEVICE,
                compute_type=WHISPER_COMPUTE,
            )
        return self.stt_model

    def speech_to_text(self, audio_file_path: str, language_code: str = "en") -> dict | None:
        """Transcribe audio file. Returns { transcript, language_code }."""
        try:
            model = self._get_stt_model()
            if model is None:
                return None

            whisper_lang = (
                language_code if language_code in ("en", "hi", "te", "kn", "ur", "ta") else None
            )
            segments, info = model.transcribe(
                audio_file_path,
                beam_size=5,
                language=whisper_lang,
            )
            transcript = " ".join(seg.text.strip() for seg in segments).strip()
            logger.info("Local STT: %s chars, lang=%s", len(transcript), info.language)
            return {"transcript": transcript, "language_code": info.language}
        except Exception as e:
            logger.error("Local STT error: %s", e, exc_info=True)
            return None

    # ─── TTS ─────────────────────────────────────────────────────────────

    def _get_tts_engine(self):
        if not self.tts_available:
            return None
        if self.tts_engine is None:
            logger.info("Loading Kokoro ONNX...")
            self.tts_engine = Kokoro(KOKORO_MODEL, KOKORO_VOICES)
        return self.tts_engine

    def text_to_speech(self, text: str, language_code: str = "en") -> str | None:
        """Synthesize speech to a WAV file path."""
        try:
            engine = self._get_tts_engine()
            if engine is None:
                return None

            lang = KOKORO_LANG_MAP.get(language_code, "en-us")
            logger.info("Local TTS: %s chars voice=%s", len(text), KOKORO_VOICE)

            samples, sample_rate = engine.create(
                text,
                voice=KOKORO_VOICE,
                speed=KOKORO_SPEED,
                lang=lang,
            )

            temp_dir = os.path.join(os.getcwd(), "uploads", "tts")
            os.makedirs(temp_dir, exist_ok=True)
            audio_path = os.path.join(
                temp_dir,
                f"local_tts_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:6]}.wav",
            )
            sf.write(audio_path, samples, sample_rate)
            logger.info("Local TTS saved: %s", audio_path)
            return audio_path
        except Exception as e:
            logger.error("Local TTS error: %s", e, exc_info=True)
            return None

    # ─── Optional mic I/O (sounddevice) ──────────────────────────────────

    def record_seconds(self, duration: float = 5.0, sample_rate: int = 16000) -> np.ndarray | None:
        """Record mono float32 audio from default microphone."""
        if sd is None or np is None:
            logger.warning("sounddevice/numpy required for record_seconds")
            return None
        logger.info("Recording %.1fs @ %d Hz...", duration, sample_rate)
        frames = int(duration * sample_rate)
        audio = sd.rec(frames, samplerate=sample_rate, channels=1, dtype="float32")
        sd.wait()
        return audio.squeeze()

    def play_file(self, path: str) -> None:
        """Play a WAV/audio file through the default output device."""
        if sd is None or sf is None:
            return
        data, rate = sf.read(path, dtype="float32")
        sd.play(data, rate)
        sd.wait()

    def text_to_speech_base64(self, text: str, language_code: str = "en") -> str | None:
        """Synthesize and return base64-encoded WAV (for Twilio / streaming)."""
        import base64
        path = self.text_to_speech(text, language_code)
        if not path or not os.path.isfile(path):
            return None
        with open(path, "rb") as f:
            return base64.b64encode(f.read()).decode("ascii")
