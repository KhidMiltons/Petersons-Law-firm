import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface FirebaseErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface FirebaseErrorBoundaryState {
  hasError: boolean;
  message: string;
  operation: string | null;
  path: string | null;
}

export class FirebaseErrorBoundary extends Component<
  FirebaseErrorBoundaryProps,
  FirebaseErrorBoundaryState
> {
  public state: FirebaseErrorBoundaryState = {
    hasError: false,
    message: '',
    operation: null,
    path: null,
  };

  public static getDerivedStateFromError(error: Error): FirebaseErrorBoundaryState {
    let parsedMessage = error.message || 'An unexpected chambers data error occurred.';
    let operation: string | null = null;
    let path: string | null = null;

    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed === 'object' && parsed.error) {
        parsedMessage = parsed.error;
        operation = parsed.operationType || null;
        path = parsed.path || null;
      }
    } catch {
      // Standard Error string
    }

    return {
      hasError: true,
      message: parsedMessage,
      operation,
      path,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('FirebaseErrorBoundary caught error:', error, info);
  }

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      message: '',
      operation: null,
      path: null,
    });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="p-6 md:p-8 rounded-2xl bg-[#FAF8F5] dark:bg-[#0D131F] border border-rose-500/40 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-cinzel font-bold text-[#121A28] dark:text-white">
              Chambers Access or Sync Interrupted
            </h3>
            <p className="text-xs text-[#4A576D] dark:text-[#9BA5B7] max-w-md mx-auto leading-relaxed">
              {this.state.message}
            </p>
            {(this.state.operation || this.state.path) && (
              <p className="text-[11px] font-mono text-[#8C6D3B] dark:text-[#C5A880]">
                {this.state.operation ? `Operation: ${this.state.operation}` : ''}{' '}
                {this.state.path ? `(${this.state.path})` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C5A880] hover:bg-[#DFBE82] text-[#0A0E17] text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reload Chambers Workspace</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
