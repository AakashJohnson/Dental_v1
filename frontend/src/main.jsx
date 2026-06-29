import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import './design-system/tokens/tokens.css';
import './index.css';
import { shouldReduceEffects } from './lib/perf.js';

// Performance guard: on mobile, low-end devices, or when the user prefers
// reduced motion, tag <html> so the CSS silences continuous decorative
// animations (sparkles, blur blobs, background-position sweeps) that otherwise
// burn the main thread and trip the non-composited-animation audit. Set before
// render so the very first paint is already lite.
if (shouldReduceEffects()) {
  document.documentElement.classList.add('perf-lite');
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
