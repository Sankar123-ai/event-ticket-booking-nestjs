import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

// Phase 1 scaffold smoke test (bootstrap verification only).
// Behavioural, test-first specs begin in Phase 5.
describe('App (scaffold smoke test)', () => {
  it('renders the EventHub heading', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /eventhub/i }),
    ).toBeInTheDocument();
  });
});
