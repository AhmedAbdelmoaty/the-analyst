// Where speech really is inside each voice file (start, end, start, end… in seconds), measured from the audio.
// The dialogue text follows these, so it waits when the speaker pauses. Re-measure when a file is replaced.
const SPEECH: Record<string, number[]> = {
  "player-1.mp3": [0.05, 0.95, 1.6, 3.75],
  "player-2.mp3": [0.15, 0.85, 1.6, 5.1],
  "sayes-ask.mp3": [0.1, 1.35],
  "sayes-fifty-loss-1.mp3": [0.3, 1.05, 1.35, 4.75],
  "sayes-fifty-loss-2.mp3": [0.2, 1.1, 1.4, 4.15, 4.5, 8.45, 8.9, 11.75, 12.15, 13.4, 13.7, 15, 15.7, 17.4, 17.7, 21.2, 21.55, 22.6, 23.15, 27.75, 28.2, 29.4, 29.7, 30.55],
  "sayes-fifty-loss-3.mp3": [0.15, 2.55, 2.9, 5.05, 5.45, 6.95, 7.35, 8.65, 9, 9.85],
  "sayes-fifty.mp3": [0.1, 1.75, 2.2, 2.9, 3.75, 5.15, 5.7, 6.35, 6.8, 7.35, 7.8, 8.5],
  "sayes-later.mp3": [0.2, 1.3, 1.6, 3.55],
  "sayes-loss-1.mp3": [0.05, 6.35, 7, 7.7],
  "sayes-loss-2.mp3": [0.15, 2.1, 2.6, 7.5, 7.9, 9.85, 10.15, 11.05, 11.5, 14.5, 15, 18.65, 18.95, 20.7, 21, 21.9, 22.4, 27.6, 28.05, 29.45, 29.75, 30.8],
  "sayes-loss-3.mp3": [0.2, 2.8, 3.25, 6.95, 7.35, 8.6, 8.9, 9.8],
  "sayes-park.mp3": [0.05, 1.6, 2, 2.45, 2.9, 3.4, 3.9, 4.7, 5.1, 6.25, 6.85, 7.8, 8.5, 9.5],
  "sayes-popup-fifty-wrong.mp3": [0.05, 1.85, 2.25, 3.25, 3.6, 5.95, 6.45, 10.1],
  "sayes-popup-fifty.mp3": [0.05, 4.85],
  "sayes-popup-later.mp3": [0.15, 0.75, 1.45, 2.1, 2.4, 3.8, 4.35, 5.05, 5.4, 9.35, 10.1, 10.65, 11.05, 12.35],
  "sayes-popup-paid-correct.mp3": [0.05, 0.85, 1.2, 2.35],
  "sayes-popup-paid.mp3": [0.05, 2.2, 2.85, 3.5, 3.9, 6.3, 6.65, 9],
  "sayes-popup-ten-paid.mp3": [0.05, 1.6, 2.8, 3.85, 4.25, 4.9, 5.3, 6.55],
  "sayes-popup-ten.mp3": [0.45, 4, 4.5, 9.55, 10.5, 10.85],
  "sayes-ten.mp3": [0.1, 0.65, 1.1, 1.55, 1.95, 2.5, 2.8, 3.45],
  "sayes-timeout.mp3": [0.6, 2.15],
  "seif-brief-1.mp3": [0.05, 2.55, 3.05, 6.05],
  "seif-brief-2.mp3": [0.2, 2.25, 2.85, 4.8, 5.1, 7.05, 7.7, 10.1, 11, 12.1, 12.5, 15.1],
  "seif-win.mp3": [0.05, 1.15, 1.65, 2.9, 3.6, 4.35, 4.65, 5.9, 6.5, 8.4, 9.05, 10.95, 11.3, 13.45],
  "tarek-1.mp3": [0.05, 2.15],
  "tarek-2.mp3": [0.25, 0.75, 1.6, 4.4, 5.15, 7.1, 7.75, 8.35, 8.65, 12.4],
  "tarek-3.mp3": [0.25, 5.4, 5.95, 8.4, 9.25, 9.7, 10.05, 10.75],
};

/** Share of the line already spoken at `time` (0–1). */
export function spokenFraction(file: string | undefined, time: number, duration: number): number {
  const cues = file ? SPEECH[file] : undefined;
  if (!cues) return duration > 0 ? Math.min(1, time / duration) : 0;
  let said = 0, total = 0;
  for (let i = 0; i < cues.length; i += 2) {
    const start = cues[i], length = cues[i + 1] - start;
    total += length; said += Math.min(length, Math.max(0, time - start));
  }
  return total ? Math.min(1, said / total) : 1;
}
