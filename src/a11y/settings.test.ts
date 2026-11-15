import { beforeEach, describe, expect, it } from 'vitest';
import { chooseMode, EASY_DEFAULTS, getSettings, resetSettings, setSettings, STANDARD_DEFAULTS } from './settings';

describe('colour theme', () => {
  beforeEach(() => resetSettings());

  it('starts dark in Standard mode and light in Easy mode', () => {
    expect(STANDARD_DEFAULTS.theme).toBe('dark');
    expect(EASY_DEFAULTS.theme).toBe('light');
    chooseMode('easy');
    expect(getSettings().theme).toBe('light');
    chooseMode('standard');
    expect(getSettings().theme).toBe('dark');
  });

  it("keeps the player's choice (nothing switches it by itself)", () => {
    chooseMode('standard');
    setSettings({ theme: 'light' });
    expect(getSettings().theme).toBe('light');
    setSettings({ textScale: 1.3 });
    expect(getSettings().theme).toBe('light');
  });

  it('no longer has the old hold-theme setting', () => {
    expect('holdTheme' in getSettings()).toBe(false);
  });
});
