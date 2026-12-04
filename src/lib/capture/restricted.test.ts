import { describe, expect, it } from 'vitest';
import { classifyUrl } from './restricted';

const restricted = (reason: string) => ({ kind: 'restricted', reason });

describe('classifyUrl', () => {
  it.each([
    'https://example.com/',
    'http://localhost:3000/app?x=1#y',
    'https://news.example.com/2026/12/story.html',
    'https://chrome.google.com/other',
  ])('allows %s', (url) => {
    expect(classifyUrl(url)).toEqual({ kind: 'ok' });
  });

  it.each([
    'chrome://extensions',
    'chrome://newtab/',
    'chrome-extension://abcdefghijklmnop/popup.html',
    'view-source:https://example.com/',
    'devtools://devtools/bundled/inspector.html',
    'edge://settings',
    'about:blank',
    'data:text/html,hi',
  ])('blocks browser page %s', (url) => {
    expect(classifyUrl(url)).toEqual(restricted('browser'));
  });

  it('blocks the Chrome Web Store (both hosts)', () => {
    expect(classifyUrl('https://chromewebstore.google.com/detail/x/abc')).toEqual(
      restricted('store'),
    );
    expect(classifyUrl('https://chrome.google.com/webstore/detail/x')).toEqual(restricted('store'));
  });

  it('blocks PDF documents opened in the built-in viewer', () => {
    expect(classifyUrl('https://example.com/report.PDF')).toEqual(restricted('pdf'));
    expect(classifyUrl('https://example.com/report.pdf?download=0')).toEqual(restricted('pdf'));
    expect(classifyUrl('https://example.com/pdf-guide')).toEqual({ kind: 'ok' });
  });

  it('flags file:// pages so the caller can check file access', () => {
    expect(classifyUrl('file:///C:/notes/index.html')).toEqual({ kind: 'file' });
  });

  it('treats a missing or malformed URL as not capturable', () => {
    expect(classifyUrl(undefined)).toEqual(restricted('unknown'));
    expect(classifyUrl('')).toEqual(restricted('unknown'));
    expect(classifyUrl('not a url')).toEqual(restricted('unknown'));
    expect(classifyUrl('ftp://example.com/')).toEqual(restricted('unknown'));
  });
});
