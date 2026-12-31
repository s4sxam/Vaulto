import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  override componentDidCatch(error: Error): void {
    console.error('Application error:', error);
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-cream px-6">
          <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-2xl border border-divider bg-card-bg p-7 text-center shadow-md">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-bg text-danger"
              aria-hidden="true"
            >
              <AlertTriangle size={24} />
            </span>
            <h1 className="text-xl font-bold text-text-primary">
              Something went wrong
            </h1>
            <p className="max-w-full break-words text-sm text-text-secondary">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 rounded-xl bg-saffron px-5 py-2.5 text-sm font-bold text-white hover:bg-saffron-dark"
            >
              Reload App
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
