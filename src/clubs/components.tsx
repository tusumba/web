import { posterFor } from './posters';
import { useState } from 'react';
import { safePhotoUrl } from './model';

export function ClubCover({ name, photo }: { name: string; photo?: string | null }) {
  const url = safePhotoUrl(photo, window.location.href);
  const [failedUrl, setFailedUrl] = useState<string>();
  return <div className="club-cover" aria-hidden="true">
    {url && failedUrl !== url ? <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} /> : <img className="club-poster" src={posterFor(name)} loading="lazy" alt="" />}
  </div>;
}

export function Loading({ text = 'Загружаем секции…' }: { text?: string }) {
  return <div className="clubs-state" role="status"><span className="clubs-spinner" aria-hidden="true"/><p>{text}</p></div>;
}

export function ErrorState({ text, retry }: { text: string; retry: () => void }) {
  return <div className="clubs-state" role="alert"><h2>{text}</h2><button className="clubs-button" onClick={retry}>Повторить</button></div>;
}

export function Pagination({ page, pages, onChange }: {page: number; pages: number; onChange: (page: number) => void}) {
  if (pages <= 1 && page <= 1) return null;
  return <nav className="clubs-pagination" aria-label="Страницы результатов">
    <button className="clubs-outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>Назад</button>
    <span>Страница {page} из {pages}</span>
    <button className="clubs-outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>Далее</button>
  </nav>;
}
