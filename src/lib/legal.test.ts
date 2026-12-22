import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { legalUrl, resolveLegalBase } from './legal';

describe('legal links', () => {
  it('falls back to the live https pages when a release build has no URL configured', () => {
    for (const configured of [undefined, '', '/gizlilik.html', 'http://x.example/gizlilik.html']) {
      expect(resolveLegalBase(configured, false)).toBe('https://watt-payi.vercel.app/');
    }
  });

  it('uses the folder of a configured https URL', () => {
    expect(resolveLegalBase('https://x.example/docs/gizlilik.html', false)).toBe('https://x.example/docs/');
  });

  it('points every document at a page that exists in public/', () => {
    for (const doc of ['privacy', 'notice'] as const) {
      for (const lang of ['tr', 'en']) {
        expect(existsSync(`public/${legalUrl(doc, lang, '')}`)).toBe(true);
      }
    }
  });
});
