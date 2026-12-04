import React from 'react';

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
    return { hasError: true, message: error.message || 'Unexpected studio error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[var(--color-bg-canvas)] text-[var(--color-text-primary)]">
          <p className="text-sm font-semibold mb-1">Studio Canvas Error</p>
          <p className="text-xs text-[var(--color-text-secondary)] mb-3 max-w-md">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3 py-1.5 rounded-[var(--radius-sm)] bg-[var(--color-accent)] text-[var(--color-accent-ink)] text-xs font-semibold cursor-pointer"
          >
            Reload Canvas
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
