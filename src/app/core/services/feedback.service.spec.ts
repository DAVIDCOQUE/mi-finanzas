import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FeedbackService } from './feedback.service';
import { SettingsService } from './settings.service';

describe('FeedbackService', () => {
  const vibrate = vi.fn();

  beforeEach(() => {
    vibrate.mockClear();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  });

  it.each([[true, 1], [false, 0]])('con la opción en %s vibra %i veces', (enabled, times) => {
    TestBed.configureTestingModule({
      providers: [{ provide: SettingsService, useValue: { feedbackEnabled: signal(enabled) } }],
    });
    TestBed.inject(FeedbackService).play('up');
    expect(vibrate).toHaveBeenCalledTimes(times);
  });
});
