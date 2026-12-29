import React from 'react';
import { reportError } from '../utils/telemetry';

export default class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { reportError(error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-zinc-950 text-white p-6 text-center">
        <p className="text-sm font-semibold">Something went wrong.</p>
        <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold">Reload</button>
      </div>
    );
  }
}
