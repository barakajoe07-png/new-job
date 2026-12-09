import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { WarmAmbientBackdrop } from './GlassMotion';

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

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary:', error, info);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      let parsedError: { error?: string; operationType?: string; path?: string } | null = null;
      try {
        parsedError = JSON.parse(this.state.message);
      } catch {
        parsedError = null;
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 relative">
          <WarmAmbientBackdrop />
          <div className="max-w-lg w-full glass-panel rounded-2xl p-8">
            <div className="flex items-center gap-3 text-red-800 mb-4">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-lg font-bold text-[#1F130D]">
                Session or Data Sync Interrupted
              </h2>
            </div>
            <p className="text-sm text-[#574134] leading-relaxed mb-5">
              {parsedError?.error
                ? `Database operation (${parsedError.operationType || 'sync'}) at ${parsedError.path || 'record'} reported: ${parsedError.error}`
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#1F130D] bg-[#FACC15] hover:bg-[#EAB308] rounded-xl shadow-[0_10px_24px_-6px_rgba(234,179,8,0.45)] transition-all whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
