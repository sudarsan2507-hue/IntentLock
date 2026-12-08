/**
 * Spoken prompts for people who cannot read. Uses the device's own speech voices,
 * which work offline on most phones. A recorded voice (see the medicine plan)
 * is always preferred when one exists.
 */
export function speak(text: string, lang = 'en-IN'): void {
  const synth = globalThis.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  const voices = synth.getVoices();
  const base = lang.split('-')[0];
  u.voice = voices.find((v) => v.lang === lang) ?? voices.find((v) => v.lang.startsWith(base)) ?? null;
  u.rate = 0.9;
  synth.speak(u);
}

export const canSpeak = () => typeof globalThis.speechSynthesis !== 'undefined';
