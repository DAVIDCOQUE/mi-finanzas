import { TestBed } from '@angular/core/testing';
import { ClockService } from './clock.service';

describe('ClockService', () => {
  afterEach(() => vi.useRealTimers());

  it('cambia de día aunque la app siga a la vista', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 23, 59, 30) });
    const { today } = TestBed.inject(ClockService);
    expect(today()).toBe('2026-12-31');
    vi.advanceTimersByTime(60_000);
    expect(today()).toBe('2027-01-01');
  });
});
