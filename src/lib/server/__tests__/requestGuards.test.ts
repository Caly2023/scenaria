import { describe, it, expect } from 'vitest';
import { isAllowedMediaUrl } from '../requestGuards';

describe('isAllowedMediaUrl', () => {
  it('accepts inline images', () => {
    expect(isAllowedMediaUrl('data:image/png;base64,iVBORw0KGgo=', 'demo')).toBe(true);
    expect(isAllowedMediaUrl('data:image/jpeg;base64,/9j/4AAQ', 'demo')).toBe(true);
  });

  it("accepts the app's own Cloudinary assets", () => {
    expect(isAllowedMediaUrl('https://res.cloudinary.com/demo/image/upload/v1/a.png', 'demo')).toBe(true);
  });

  it('rejects other Cloudinary accounts when the cloud name is known', () => {
    expect(isAllowedMediaUrl('https://res.cloudinary.com/other/image/upload/a.png', 'demo')).toBe(false);
  });

  it('rejects any other host or scheme', () => {
    expect(isAllowedMediaUrl('http://res.cloudinary.com/demo/a.png', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('https://169.254.169.254/latest/meta-data', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('https://res.cloudinary.com.evil.com/demo/a.png', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('https://user@res.cloudinary.com/demo/a.png', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('file:///etc/passwd', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('data:text/html;base64,PHNjcmlwdD4=', 'demo')).toBe(false);
    expect(isAllowedMediaUrl('not a url', 'demo')).toBe(false);
  });
});
