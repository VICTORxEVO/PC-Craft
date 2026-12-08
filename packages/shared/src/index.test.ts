import { describe, expect, it } from 'vitest';
import { APP_NAME, API_VERSION } from './index.js';

describe('@ibuildit/shared bootstrap', () => {
  it('exports core app metadata', () => {
    expect(APP_NAME).toBe('I Build It');
    expect(API_VERSION).toBe('v1');
  });
});
