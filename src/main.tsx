import { StrictMode, Component, ReactNode, ErrorInfo } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center font-sans">
          <div className="bg-slate-800 border border-slate-700 p-8 rounded-lg max-w-md w-full shadow-xl">
            <div className="text-amber-400 mb-3 text-2xl font-bold">Application Error</div>
            <p className="text-slate-300 text-sm mb-4 leading-relaxed">
              An unexpected error occurred while loading the dashboard.
            </p>
            {this.state.error?.message && (
              <div className="bg-slate-950 p-3 rounded text-left text-xs font-mono text-red-400 mb-6 overflow-auto max-h-32 border border-slate-800">
                {this.state.error.message}
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="w-full bg-[#0E2F44] hover:bg-[#153e57] text-white font-bold py-2.5 px-4 rounded text-xs uppercase tracking-wider border border-[#1A415C] cursor-pointer transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);

// Register PWA Service Worker for Offline Capability & App Installability
try {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('PWA Service Worker registered successfully with scope:', reg.scope);
        })
        .catch((err) => {
          console.log('PWA Service Worker registration skipped or failed:', err);
        });
    });
  }
} catch (e) {
  console.warn('[PWA] Service Worker is not supported or is restricted in this context:', e);
}

