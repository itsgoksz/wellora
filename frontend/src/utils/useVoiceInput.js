import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { triggerHaptic } from './haptics';
import { playClickSound } from './audio';

/**
 * On-Device Speech-to-Text using Web Speech API (Safari / iOS / Chrome / Android)
 * Zero LLM, zero latency, zero cloud API cost.
 */
export function useVoiceInput({ onFinalResult, onInterimResult } = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  const recognitionRef = useRef(null);

  const onFinalRef = useRef(onFinalResult);
  const onInterimRef = useRef(onInterimResult);

  useEffect(() => {
    onFinalRef.current = onFinalResult;
    onInterimRef.current = onInterimResult;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        triggerHaptic('medium');
        playClickSound();
      };

      recognition.onresult = (event) => {
        let currentTranscript = '';
        let isFinal = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          currentTranscript += item[0].transcript;
          if (item.isFinal) isFinal = true;
        }

        setTranscript(currentTranscript);
        onInterimRef.current?.(currentTranscript);

        if (isFinal) {
          triggerHaptic('light');
          onFinalRef.current?.(currentTranscript);
        }
      };

      recognition.onerror = (event) => {
        console.warn('[Wellora Voice] Speech recognition note:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;

      return () => {
        try {
          recognition.abort();
        } catch {}
      };
    }
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      setTranscript('');
      recognitionRef.current.start();
    } catch (e) {
      // If already active, restart
      recognitionRef.current.stop();
      setTimeout(() => {
        try {
          recognitionRef.current.start();
        } catch {}
      }, 100);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    try {
      recognitionRef.current.stop();
      setIsListening(false);
      triggerHaptic('light');
    } catch (e) {}
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return useMemo(() => ({
    isListening,
    transcript,
    isSupported,
    startListening,
    stopListening,
    toggleListening
  }), [isListening, transcript, isSupported, startListening, stopListening, toggleListening]);
}

