import { useState, useRef, useCallback } from 'react';
import { API_BASE, getAuthHeaders } from '../utils/api';

const RECORD_TIMESLICE_MS = 400;

function pickRecorderMimeType() {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

/**
 * Record in the browser (MediaRecorder), transcribe on the server (faster-whisper).
 * Server does not use PortAudio — mic is only in the browser.
 */
export function useClinicalVoiceDictation({ authRole = 'doctor', languageCode = 'en' } = {}) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const draftBaseRef = useRef('');
  const mimeTypeRef = useRef('audio/webm');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const transcribeBlob = useCallback(async (audioBlob) => {
    const ext = mimeTypeRef.current.includes('mp4') ? 'm4a' : 'webm';
    const formData = new FormData();
    formData.append('audio', audioBlob, `clinical-note.${ext}`);
    formData.append('language_code', languageCode);
    const headers = getAuthHeaders(authRole);
    delete headers['Content-Type'];

    const res = await fetch(`${API_BASE}/${authRole}/clinical-voice/stt`, {
      method: 'POST',
      headers,
      body: formData,
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || 'Transcription failed');
    }
    return (data.transcript || '').trim();
  }, [authRole, languageCode]);

  const stopRecording = useCallback(() => new Promise((resolve) => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      resolve(null);
      return;
    }

    const finalize = async () => {
      setIsRecording(false);
      stopStream();

      const blob = new Blob(chunksRef.current, {
        type: mimeTypeRef.current || recorder.mimeType || 'audio/webm',
      });
      chunksRef.current = [];

      if (!blob.size) {
        setError('No audio captured. Allow microphone access and speak after clicking Record.');
        resolve(null);
        return;
      }

      setIsProcessing(true);
      setError('');
      try {
        const transcript = await transcribeBlob(blob);
        if (!transcript) {
          setError('No speech detected. Try again and speak clearly.');
          resolve({ transcript: '', mergedDraft: draftBaseRef.current });
          return;
        }
        const base = draftBaseRef.current;
        const merged = base ? `${base} ${transcript}` : transcript;
        resolve({ transcript, mergedDraft: merged });
      } catch (err) {
        const msg = err.message || 'Transcription failed';
        setError(
          msg.includes('PortAudio')
            ? 'Server audio setup issue. Rebuild the backend with ffmpeg, or enable Groq/Sarvam STT in .env.'
            : msg,
        );
        resolve(null);
      } finally {
        setIsProcessing(false);
      }
    };

    recorder.onstop = () => {
      finalize();
    };

    try {
      if (recorder.state === 'recording') {
        recorder.requestData();
      }
      recorder.stop();
    } catch {
      finalize();
    }
  }), [stopStream, transcribeBlob]);

  const startRecording = useCallback(async (currentDraft = '') => {
    setError('');
    draftBaseRef.current = currentDraft || '';

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setError('Microphone requires HTTPS or localhost. Open the app via https:// or http://localhost.');
      return false;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not support microphone recording.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      streamRef.current = stream;

      const mimeType = pickRecorderMimeType();
      mimeTypeRef.current = mimeType || 'audio/webm';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data?.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onerror = () => {
        setError('Recording failed in the browser. Try again.');
        setIsRecording(false);
        stopStream();
      };

      recorder.start(RECORD_TIMESLICE_MS);
      setIsRecording(true);
      return true;
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone blocked. Allow mic access in browser settings and retry.');
      } else if (name === 'NotFoundError') {
        setError('No microphone found. Connect a mic and retry.');
      } else {
        setError('Could not start recording. Check microphone permissions.');
      }
      stopStream();
      return false;
    }
  }, [stopStream]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      try {
        if (recorder.state === 'recording') recorder.requestData();
        recorder.stop();
      } catch { /* ignore */ }
    }
    chunksRef.current = [];
    setIsRecording(false);
    setIsProcessing(false);
    stopStream();
  }, [stopStream]);

  const speakText = useCallback(async (text) => {
    const trimmed = (text || '').trim();
    if (!trimmed) return false;

    const res = await fetch(`${API_BASE}/${authRole}/clinical-voice/tts`, {
      method: 'POST',
      headers: getAuthHeaders(authRole),
      body: JSON.stringify({ text: trimmed, language_code: languageCode }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Could not read note aloud');
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    await new Promise((resolve, reject) => {
      audio.onended = () => {
        URL.revokeObjectURL(url);
        resolve();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Playback failed'));
      };
      audio.play().catch(reject);
    });
    return true;
  }, [authRole, languageCode]);

  return {
    isRecording,
    isProcessing,
    error,
    setError,
    startRecording,
    stopRecording,
    cancelRecording,
    speakText,
  };
}
