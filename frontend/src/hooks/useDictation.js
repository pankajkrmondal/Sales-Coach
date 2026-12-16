import { useEffect, useRef, useState } from 'react';

/**
 * Speech to text with the browser's own Web Speech API: free, no key, no server of ours.
 * Chrome and Edge (desktop and Android) support it; elsewhere `supported` is false and
 * the caller hides its microphone button. Chrome sends the audio to Google's speech
 * service to transcribe it.
 *
 * Words appear in the text box as they are recognised (interim results), added after
 * whatever was already typed. Recognition stops on stop(), after a pause in speech,
 * or when the component unmounts.
 */
const Recognition = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

const ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow the microphone for this site in your browser, then try again.',
  'service-not-allowed': 'Microphone access is blocked. Allow the microphone for this site in your browser, then try again.',
  'audio-capture': 'No microphone was found. Check that one is connected.',
  network: 'Speech recognition needs an internet connection. Check your connection and try again.',
};

/**
 * @param {{ onText: (text: string) => void, onError?: (message: string) => void }} p
 *   onText receives the whole box text each time (what was typed before + what was said)
 */
export function useDictation({ onText, onError }) {
  const recRef = useRef(null);
  const [listening, setListening] = useState(false);
  const handlers = useRef({ onText, onError });
  handlers.current = { onText, onError };

  useEffect(() => () => recRef.current?.abort(), []);

  /** Starts listening; `before` is the text already in the box, kept in front of the speech. */
  function start({ lang = 'en-IN', before = '' } = {}) {
    if (!Recognition || recRef.current) return;
    const rec = new Recognition();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    const lead = before.trim() ? `${before.trimEnd()} ` : '';
    let heard = ''; // final results so far
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const r = e.results[i];
        if (r.isFinal) heard += `${r[0].transcript} `;
        else interim += r[0].transcript;
      }
      handlers.current.onText(`${lead}${heard}${interim}`.replace(/\s+/g, ' ').trimStart());
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      handlers.current.onError?.(ERRORS[e.error] || 'Speech recognition stopped. Please try again or type your message.');
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      handlers.current.onError?.('Speech recognition could not start. Please try again.');
    }
  }

  /** Stops listening; words already recognised stay in the box. */
  function stop() {
    recRef.current?.stop();
  }

  return { supported: Boolean(Recognition), listening, start, stop };
}
