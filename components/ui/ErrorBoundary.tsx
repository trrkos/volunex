import React from 'react';
import { Button } from './Button';

type ErrorBoundaryState = {
  hasError: boolean;
  error: unknown;
};

type ErrorBoundaryProps = React.PropsWithChildren;

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.error('ErrorBoundary caught an error', error);
  }

  render() {
    if (!this.state.hasError) return (this as React.Component<ErrorBoundaryProps, ErrorBoundaryState>).props.children;

    const errMsg = this.state.error instanceof Error ? this.state.error.message : String(this.state.error);
    const isDev = import.meta.env.DEV;

    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-6 py-16">
        <div className="max-w-lg w-full bg-white border border-stone-200 rounded-[2rem] p-8 text-center shadow-sm">
          <div className="text-2xl font-serif text-stone-900">Что-то пошло не так</div>
          <div className="mt-3 text-sm text-stone-500">
            Мы уже фиксируем проблему. Попробуйте обновить страницу.
          </div>
          {isDev && errMsg && (
            <div className="mt-4 p-3 bg-red-50 border border-red-100 rounded-xl text-left text-xs font-mono text-red-700 break-all">
              {errMsg}
            </div>
          )}
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                window.location.href = '#/';
              }}
            >
              На главную
            </Button>
            <Button
              onClick={() => {
                window.location.reload();
              }}
            >
              Обновить
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
