# Offline voice models (Kokoro TTS)

Place these files in this folder for local text-to-speech:

| File | Purpose |
|------|---------|
| `kokoro-v1.0.onnx` | Kokoro v1.0 ONNX weights (recommended) |
| `voices-v1.0.bin` | Voice pack for v1.0 |

Legacy v0.19 also supported: `kokoro-v0_19.onnx` + `voices.json`.

## Download (v1.0)

From [kokoro-onnx model-files-v1.0](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0):

- `kokoro-v1.0.onnx`
- `voices-v1.0.bin`

Copy both into `backend/models/voice/`.

## Verify

```bash
cd backend
python -c "from services.local_voice_service import LocalVoiceService; s=LocalVoiceService(); print('TTS ready:', s.tts_available)"
```

Set custom paths in `backend/.env`:

```env
LOCAL_KOKORO_MODEL=backend/models/voice/kokoro-v0_19.onnx
LOCAL_KOKORO_VOICES=backend/models/voice/voices.json
```

STT (Whisper) models download automatically on first use via `faster-whisper` into the Hugging Face cache.
