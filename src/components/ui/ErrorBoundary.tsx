import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BugPage } from './ErrorPages';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public override render() {
    if (this.state.hasError) {
      return <BugPage error={this.state.error || undefined} onReload={() => window.location.reload()} />;
    }

    return this.props.children;
  }
}
