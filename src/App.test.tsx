import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { setupIonicReact } from '@ionic/react';
import App from './App';

test('signed-out users see the login screen', async () => {
  window.history.replaceState({}, '', '/login');
  setupIonicReact({ animated: false });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [] }) }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'BİST Portföy' })).toBeInTheDocument();
  await waitFor(() => expect(document.querySelector('.ion-page-invisible')).toBeNull());
  vi.unstubAllGlobals();
});
