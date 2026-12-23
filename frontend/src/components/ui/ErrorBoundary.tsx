import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';

/** Keeps the menu usable if one page crashes, instead of blanking the whole site. */
export class PageErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error('Page crashed', error, info.componentStack); }

  componentDidUpdate(previous: { resetKey?: string }) {
    // Navigating to another page clears the error.
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="error-state" role="alert"><AlertCircle size={19} /><div><strong>This page could not be shown</strong><p>Something went wrong while displaying it. Your saved assessments are not affected.</p><button className="text-button" onClick={() => this.setState({ failed: false })}>Try again</button></div></div>;
  }
}
