import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import './i18n'
import App from './App.tsx'

const savedDarkTheme = localStorage.getItem('sabige-dark') === 'true'
document.documentElement.dataset.theme = savedDarkTheme ? 'dark' : 'light'
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', savedDarkTheme ? '#0A1B31' : '#B6E3FF')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js')
  })
}
