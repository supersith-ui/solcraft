import { describe, expect, it } from 'vitest';
import { isPublicPath } from './proxy';

describe('isPublicPath', () => {
  it.each(['/', '/design', '/login', '/auth/confirm', '/setup'])('%s is open without an account', (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  it.each(['/projects', '/projects/00000000-0000-4000-8000-000000000000', '/design/import', '/designer', '/loginx'])(
    '%s needs an account',
    (path) => {
      expect(isPublicPath(path)).toBe(false);
    },
  );
});
