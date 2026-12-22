import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Loading } from '../clubs/components';
import { ApiFailure, useData } from './api';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="account-profile proposal-page">
      <Link className="clubs-back" to="/account">
        ← К аккаунту
      </Link>
      <h1>{title}</h1>
      {children}
    </div>
  );
}

export function Data<T>({
  path,
  children,
  failure,
  missing,
}: {
  path: string;
  children: (value: T, retry: () => void) => ReactNode;
  failure?: string;
  missing?: string;
}) {
  const { resource, retry } = useData<T>(path);
  if (resource.status === 'loading') return <Loading text="Загружаем данные…" />;
  if (resource.status === 'error') {
    const status = resource.error instanceof ApiFailure ? resource.error.status : 0;
    return (
      <ErrorState
        text={
          status === 404 && missing
            ? missing
            : status === 403
              ? 'Недостаточно прав для просмотра.'
              : failure || 'Не удалось загрузить данные. Попробуйте позже.'
        }
        retry={retry}
      />
    );
  }
  return children(resource.data, retry);
}
export function Feedback({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="reg-error">
      {error}
    </p>
  ) : null;
}
