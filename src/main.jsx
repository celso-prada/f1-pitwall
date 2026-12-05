import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { registerSW } from './utils/registerSW'
import { applyStoredTextSize } from './hooks/useTextSize'

// Tamanho do texto escolhido pelo usuário, antes do 1º render (sem piscar).
applyStoredTextSize()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

registerSW()
