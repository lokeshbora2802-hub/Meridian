'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

type GlobeErrorBoundaryProps = {
  children: ReactNode;
};

type GlobeErrorBoundaryState = {
  failed: boolean;
};

export class GlobeErrorBoundary extends Component<GlobeErrorBoundaryProps, GlobeErrorBoundaryState> {
  state: GlobeErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): GlobeErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The interactive globe could not render.', error, info);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="globe-safe-fallback" role="status">
          <strong>Interactive globe unavailable</strong>
          <span>Use the market selector below to continue comparing live ETF proxies.</span>
        </div>
      );
    }

    return this.props.children;
  }
}
