import React from 'react'
import { createRoot } from 'react-dom/client'
import './styles/index.css'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './pages/App'
import GaitAnalysis from './pages/GaitAnalysis'

createRoot(document.getElementById('root')!).render(
    <BrowserRouter>
        <Routes>
            <Route path="/" element={<App />} />
            <Route path="/gait" element={<GaitAnalysis />} />
        </Routes>
    </BrowserRouter>
)