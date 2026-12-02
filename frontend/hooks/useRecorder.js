import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Real microphone recording using getUserMedia + MediaRecorder.
 * status: 'idle' | 'requesting' | 'recording' | 'paused' | 'stopped'
 * Exposes an AnalyserNode (analyser) so a canvas can draw live waveforms.
 */
export default function useRecorder({ maxSeconds = 60 } = {}) {
  const [status, setStatus] = useState('idle');
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [error, setError] = useState(null);
  const [analyser, setAnalyser] = useState(null);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const audioCtxRef = useRef(null);
  const timerRef = useRef(null);
  const secondsRef = useRef(0);
  const urlRef = useRef(null);

  const stopTimer = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = setInterval(() => {
      secondsRef.current += 1;
      setSeconds(secondsRef.current);
      if (secondsRef.current >= maxSeconds && recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    }, 1000);
  }, [maxSeconds]);

  const releaseMedia = useCallback(() => {
    stopTimer();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    setAnalyser(null);
  }, []);

  const clearUrl = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  };

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Your browser does not support microphone recording. Please use a recent version of Chrome, Edge, Firefox or Safari.');
      return;
    }
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const node = ctx.createAnalyser();
        node.fftSize = 256;
        source.connect(node);
        audioCtxRef.current = ctx;
        setAnalyser(node);
      }

      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        clearUrl();
        urlRef.current = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(urlRef.current);
        setStatus('stopped');
        releaseMedia();
      };
      recorder.onerror = () => {
        setError('Something went wrong while recording. Please try again.');
        setStatus('idle');
        releaseMedia();
      };
      recorderRef.current = recorder;
      secondsRef.current = 0;
      setSeconds(0);
      setAudioBlob(null);
      clearUrl();
      setAudioUrl(null);
      recorder.start();
      startTimer();
      setStatus('recording');
    } catch (err) {
      releaseMedia();
      setStatus('idle');
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        setError('Microphone permission was denied. Allow microphone access in your browser address bar and try again.');
      } else if (err && err.name === 'NotFoundError') {
        setError('No microphone was found. Connect a microphone and try again.');
      } else if (err && err.name === 'NotReadableError') {
        setError('Your microphone is being used by another app. Close it and try again.');
      } else {
        setError('Could not access the microphone. Please check your device settings.');
      }
    }
  }, [releaseMedia, startTimer]);

  const pause = useCallback(() => {
    const r = recorderRef.current;
    if (r && r.state === 'recording') {
      r.pause();
      stopTimer();
      setStatus('paused');
    }
  }, []);

  const resume = useCallback(() => {
    const r = recorderRef.current;
    if (r && r.state === 'paused') {
      r.resume();
      startTimer();
      setStatus('recording');
    }
  }, [startTimer]);

  const stop = useCallback(() => {
    const r = recorderRef.current;
    if (r && r.state !== 'inactive') r.stop();
  }, []);

  const reset = useCallback(() => {
    const r = recorderRef.current;
    if (r && r.state !== 'inactive') {
      r.onstop = null;
      r.stop();
    }
    releaseMedia();
    clearUrl();
    secondsRef.current = 0;
    setSeconds(0);
    setAudioUrl(null);
    setAudioBlob(null);
    setError(null);
    setStatus('idle');
  }, [releaseMedia]);

  useEffect(() => () => {
    const r = recorderRef.current;
    if (r && r.state !== 'inactive') {
      r.onstop = null;
      r.stop();
    }
    releaseMedia();
    clearUrl();
  }, [releaseMedia]);

  return { status, seconds, audioUrl, audioBlob, error, analyser, start, pause, resume, stop, reset };
}
