import React from 'react'
import ReactDOM from 'react-dom/client'
// Bundled fonts keep type identical in preview, thumbnails and encoded exports on every machine.
import '@fontsource-variable/inter'
import '@fontsource-variable/geist'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/archivo'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/syne'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource-variable/caveat'
import '@fontsource/instrument-serif'
import '@fontsource/anton'
import App from './app/App'
import { applyThemePreference, readThemePreference } from './app/theme'
import './app/styles.css'
import './app/parity.css'

applyThemePreference(readThemePreference())

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
