#!/usr/bin/env python3
"""Verify offline voice dependencies and model files. Run: python scripts/check_voice_deps.py"""
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

REQUIRED = [
    ("faster_whisper", "faster-whisper"),
    ("kokoro_onnx", "kokoro-onnx"),
    ("soundfile", "soundfile"),
    ("numpy", "numpy"),
    ("onnxruntime", "onnxruntime"),
]

OPTIONAL = [
    ("sounddevice", "sounddevice (server mic only — not needed for browser voice notes)"),
]


def main():
    print("=== Voice dependency check ===\n")
    ok = True
    for mod, pip_name in REQUIRED:
        try:
            __import__(mod)
            print(f"  OK  {pip_name}")
        except ImportError:
            print(f"  MISSING  {pip_name}  ->  pip install {pip_name}")
            ok = False

    print()
    for mod, label in OPTIONAL:
        try:
            __import__(mod)
            print(f"  OK  {label}")
        except (ImportError, OSError) as e:
            print(f"  SKIP  {label} ({e})")

    import shutil
    ffmpeg = shutil.which('ffmpeg')
    print(f"\n  {'OK' if ffmpeg else 'MISSING'}  ffmpeg (required to transcribe webm from browser)")
    if not ffmpeg:
        ok = False

    from services.voice_provider import get_voice_provider
    caps = get_voice_provider().capabilities()
    print("\n=== VoiceProvider capabilities ===")
    for k, v in caps.items():
        print(f"  {k}: {v}")

    if not caps.get("stt_local") and not caps.get("stt_sarvam"):
        print("\nWARNING: No STT backend available.")
        ok = False
    if not caps.get("tts_local") and not caps.get("stt_sarvam"):
        print("\nWARNING: No TTS backend available (add Kokoro model files or SARVAM_API_KEY).")

    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
