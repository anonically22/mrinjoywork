import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ToastStack } from './components/toast.jsx';
import { Router } from './router.jsx';
import { StoreProvider } from './store.jsx';

function App() {
  return (
    <StoreProvider>
      <Router />
      <ToastStack />
    </StoreProvider>
  );
}

const rootEl = document.getElementById('app');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
