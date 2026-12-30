import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';

export type FeedbackKind = 'tap' | 'up' | 'down' | 'done' | 'saved';

interface FeedbackPattern {
  /** Notas en hercios, una tras otra. */
  notes: readonly number[];
  /** Milisegundos de vibración, alternados con pausas. */
  vibration: number[];
}

const PATTERNS: Readonly<Record<FeedbackKind, FeedbackPattern>> = {
  tap: { notes: [], vibration: [8] },
  up: { notes: [659, 880], vibration: [18] },
  down: { notes: [440, 330], vibration: [10, 40, 10] },
  done: { notes: [523, 659, 784, 1047], vibration: [20, 50, 20, 50, 70] },
  saved: { notes: [784, 1047], vibration: [22] },
};
const NOTE_GAP = 0.085;
const NOTE_LENGTH = 0.22;
const VOLUME = 0.14;

/** Sonido y vibración de las acciones. Los sonidos se sintetizan, así que no hay archivos que descargar. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly settings = inject(SettingsService);
  private audio: AudioContext | null = null;
  private playing = 0;

  play(kind: FeedbackKind): void {
    if (!this.settings.feedbackEnabled()) {
      return;
    }
    const { notes, vibration } = PATTERNS[kind];
    this.window?.navigator.vibrate?.(vibration);
    if (notes.length) {
      this.playNotes(notes);
    }
  }

  private playNotes(notes: readonly number[]): void {
    if (!this.window || !('AudioContext' in this.window)) {
      return;
    }
    const audio = (this.audio ??= new AudioContext());
    // Un sonido que no puede sonar no debe interrumpir la acción.
    audio.resume().catch(() => undefined);
    notes.forEach((frequency, index) => {
      const start = audio.currentTime + index * NOTE_GAP;
      const oscillator = new OscillatorNode(audio, { type: 'triangle', frequency });
      const gain = new GainNode(audio, { gain: 0 });
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(VOLUME, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_LENGTH);
      oscillator.connect(gain).connect(audio.destination);
      this.playing++;
      oscillator.onended = () => {
        // En reposo se suspende para no gastar batería.
        if (--this.playing === 0) {
          audio.suspend().catch(() => undefined);
        }
      };
      oscillator.start(start);
      oscillator.stop(start + NOTE_LENGTH);
    });
  }
}
