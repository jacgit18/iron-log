import { describe, it, expect } from 'vitest';
import { VIDEO_ERR, isVideoUrl } from './data.js';

describe('video link check', () => {
  it('accepts http:// and https:// links', () => {
    expect(isVideoUrl('http://x.y/z')).toBe(true);
    expect(isVideoUrl('https://x.y/z')).toBe(true);
  });
  it('accepts the scheme in any case (a phone capitalizes it), refuses spaces inside and a bare scheme', () => {
    expect(isVideoUrl('Https://x.y/z')).toBe(true);
    expect(isVideoUrl('HTTP://x.y')).toBe(true);
    expect(isVideoUrl('https://x.y/a b')).toBe(false);
    expect(isVideoUrl('https://')).toBe(false);
    expect(isVideoUrl('')).toBe(true);
  });
  it('refuses other schemes and bare domains', () => {
    expect(isVideoUrl('ftp://x')).toBe(false);
    expect(isVideoUrl('x.y/z')).toBe(false);
  });
  it('the message names both schemes the check accepts', () => {
    expect(VIDEO_ERR).toBe('Video link should start with http:// or https://');
  });
});
