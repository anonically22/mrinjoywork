import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-xl bg-white p-6 shadow-sm border border-slate-200">
        <h1 className="text-xl font-semibold text-slate-900">Mrinjoy Work</h1>
        <p className="mt-2 text-sm text-slate-600">IP Case Manager — ready</p>
      </div>
    </div>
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
