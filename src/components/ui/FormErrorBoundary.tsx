import { Component, type ErrorInfo, type ReactNode } from 'react';
import i18n from 'i18next';
import { Button } from './Button';

interface State {
  hasError: boolean;
}

/** Keeps a broken form from taking the whole screen down; offers to start it again. */
export class FormErrorBoundary extends Component<{ children: ReactNode }, State> {
  public override state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Form error:', error, errorInfo.componentStack);
  }

  public override render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" className="fixed inset-x-4 bottom-6 z-[5100] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#1c1c1c] p-4 shadow-2xl">
        <p className="flex-1 text-subhead text-white/80">{i18n.t('errors.form.message')}</p>
        <Button size="sm" variant="secondary" onClick={() => this.setState({ hasError: false })}>
          {i18n.t('common.retry')}
        </Button>
      </div>
    );
  }
}
