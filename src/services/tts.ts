export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakLessonText(
  text: string,
  lang: 'ar' | 'fr' | 'en' = 'ar',
  rate = 0.95,
  onEnd?: () => void,
  onError?: () => void
): boolean {
  if (!isSpeechSupported()) {
    onError?.();
    return false;
  }

  window.speechSynthesis.cancel();

  // Strip LaTeX dollar signs and common commands for cleaner audio reading
  const cleaned = text
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, ' ')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1 على $2')
    .replace(/\\times/g, ' ضرب ')
    .replace(/\\parallel/g, ' يوازي ')
    .replace(/\\implies/g, ' إذن ')
    .replace(/\\rightarrow/g, ' يعطي ')
    .replace(/\\sqrt/g, ' جذر ')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const utterance = new SpeechSynthesisUtterance(cleaned);
  const langMap = {
    ar: 'ar-DZ',
    fr: 'fr-FR',
    en: 'en-US',
  };
  utterance.lang = langMap[lang];
  utterance.rate = rate;

  const voices = window.speechSynthesis.getVoices();
  const prefix = lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr' : 'en';
  const matchedVoice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onError?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
