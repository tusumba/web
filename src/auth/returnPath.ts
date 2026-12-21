import type { Location } from 'react-router-dom';

/** При входе из карточки сохраняем также контекст кнопки «Назад к каталогу». */
export function authOrigin(location: Location) {
  return { from: location.pathname + location.search + location.hash, previous: location.state };
}

/** Только внутренний маршрут, без внешнего URL или циклической авторизации. */
export function returnPath(state: unknown): string {
  const from = state && typeof state === 'object' && 'from' in state ? state.from : undefined;
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.includes('\\') || Array.from(from).some(char => char.charCodeAt(0) <= 32)) return '/account';
  try {
    const url = new URL(from, 'https://tusumba.invalid');
    const pathname = decodeURIComponent(url.pathname);
    if (url.origin !== 'https://tusumba.invalid' || /^\/(login|register)(?:\/|$)/i.test(pathname) || pathname.startsWith('//') || pathname.includes('\\')) return '/account';
    return url.pathname + url.search + url.hash;
  } catch { return '/account'; }
}
