import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)


// PWA support is enabled only for a deployed HTTPS web app. Electron's file://
// build does not register a service worker. The worker caches only static app
// assets, never user-selected images or export blobs.
if (
  import.meta.env.PROD &&
  window.location.protocol === 'https:' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((error) => {
      console.warn('WatermarkIn offline app shell could not be registered:', error)
    })
  })
}
