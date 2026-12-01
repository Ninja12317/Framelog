import { createRoot } from 'react-dom/client';
import { AuthProvider } from './contexts/AuthContext';
import { MotionPreferenceProvider } from './hooks/useMotionPreference';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <MotionPreferenceProvider>
    <AuthProvider>
      <App />
    </AuthProvider>
  </MotionPreferenceProvider>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Service worker registration can fail silently in restricted iframe sandboxes
    });
  });
}
