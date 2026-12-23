import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { PageErrorBoundary } from './ErrorBoundary';

function Broken(): JSX.Element { throw new Error('chart failed'); }

describe('page error boundary', () => {
  it('shows a recoverable message instead of a blank site', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<div><nav>menu</nav><PageErrorBoundary><Broken /></PageErrorBoundary></div>);
    expect(screen.getByRole('alert')).toHaveTextContent('This page could not be shown');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByText('menu')).toBeInTheDocument();
  });
});
