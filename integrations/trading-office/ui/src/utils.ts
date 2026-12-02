// Utility helpers for DOM and string sanitization
export const $ = <T extends HTMLElement = HTMLElement>(selector: string): T =>
  document.querySelector<T>(selector)!;

export const esc = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!)
  );

export const displayTime = (value: string): string => {
  const d = new Date(value);
  return Number.isNaN(d.valueOf())
    ? '—'
    : d.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
};

export const activeStatus = (status: string): boolean =>
  ['running', 'queued', 'starting'].includes(status);
