import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Immediately purge any stale mock data cached in browser localStorage
try {
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith('autocore_')) {
      localStorage.removeItem(key);
    }
  });
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
