import { createId } from './id';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('createId', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('genera un UUID v4', () => {
    expect(createId()).toMatch(UUID_V4);
  });

  it('genera un UUID v4 sin crypto.randomUUID', () => {
    const original = crypto;
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array<ArrayBuffer>) => original.getRandomValues(bytes),
    });
    expect(createId()).toMatch(UUID_V4);
  });
});
