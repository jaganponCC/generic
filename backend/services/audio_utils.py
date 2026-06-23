"""Convert uploaded browser audio (webm/ogg) to WAV for STT backends."""

from __future__ import annotations

import logging
import os
import shutil
import subprocess
import uuid

logger = logging.getLogger(__name__)


def _find_ffmpeg() -> str | None:
    ffmpeg_path = shutil.which('ffmpeg')
    if ffmpeg_path:
        return ffmpeg_path
    if os.name == 'nt':
        for path in (
            os.path.expandvars(
                r'%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-8.1-full_build\bin\ffmpeg.exe'
            ),
            r'C:\ProgramData\WinGet\Links\ffmpeg.exe',
            r'C:\ffmpeg\bin\ffmpeg.exe',
            r'C:\Program Files\ffmpeg\bin\ffmpeg.exe',
        ):
            if path and os.path.isfile(path):
                return path
    return None


def convert_audio_to_wav(input_path: str) -> tuple[str, str | None]:
    """
    Normalize audio to 16 kHz mono WAV for faster-whisper / Groq / Sarvam.

    Returns:
        (path_for_stt, temp_path_to_delete_or_none)
    """
    if not input_path or not os.path.isfile(input_path):
        raise FileNotFoundError(f'Audio file not found: {input_path}')

    if input_path.lower().endswith('.wav'):
        return input_path, None

    out_dir = os.path.dirname(input_path) or os.getcwd()
    output_path = os.path.join(out_dir, f"stt_{uuid.uuid4().hex}.wav")

    ffmpeg_path = _find_ffmpeg()
    if ffmpeg_path:
        try:
            result = subprocess.run(
                [
                    ffmpeg_path, '-y', '-i', input_path,
                    '-ar', '16000', '-ac', '1', '-acodec', 'pcm_s16le',
                    output_path,
                ],
                capture_output=True,
                timeout=60,
                check=False,
            )
            if result.returncode == 0 and os.path.isfile(output_path) and os.path.getsize(output_path) > 0:
                logger.info('STT audio converted via ffmpeg: %s', output_path)
                return output_path, output_path
            stderr = (result.stderr or b'').decode(errors='replace')[:500]
            logger.warning('ffmpeg conversion failed (code %s): %s', result.returncode, stderr)
        except Exception as e:
            logger.warning('ffmpeg conversion error: %s', e)

    try:
        from pydub import AudioSegment
        audio = AudioSegment.from_file(input_path)
        audio = audio.set_frame_rate(16000).set_channels(1)
        audio.export(output_path, format='wav')
        if os.path.isfile(output_path) and os.path.getsize(output_path) > 0:
            logger.info('STT audio converted via pydub: %s', output_path)
            return output_path, output_path
    except Exception as e:
        logger.warning('pydub conversion failed: %s', e)

    raise RuntimeError(
        'Could not convert audio for transcription. Install ffmpeg on the server '
        '(Docker: apt install ffmpeg; Windows: winget install ffmpeg).'
    )


def prepare_audio_for_stt(input_path: str) -> tuple[str, str | None]:
    """Wrapper used before any STT provider."""
    return convert_audio_to_wav(input_path)
