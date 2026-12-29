import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { initTelemetry, track } from './utils/telemetry'
import { initPopupScrollLock } from './utils/popupScrollLock'
import { initAndroidBack } from './utils/androidBack'
import { initRipple } from './utils/ripple'

// Refraction glass needs url() backdrop filters, which only Chromium (and Android WebView) supports
// Desktop Chrome can bend the page behind glass with an SVG backdrop filter. Android's WebView cannot: it paints the
// filtered area as a plain rectangle, which shows up as bright square corners behind the rounded sheet and nav.
// So Android gets blur + tint with the corners clipped, and only desktop Chrome gets the refraction.
const ua = navigator.userAgent;
if (/Android/.test(ua)) document.documentElement.classList.add('lg-android');
else if (/Chrome\//.test(ua) && !/CriOS|EdgiOS|Edg\//.test(ua)) document.documentElement.classList.add('lg-refract');

initTelemetry()
initPopupScrollLock()
initAndroidBack()
initRipple()
track('app_open')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
