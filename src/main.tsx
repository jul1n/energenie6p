import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

import { ErrorBoundary } from './components/ErrorBoundary'
import { StorageAlert } from './components/StorageAlert'

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ErrorBoundary>
            <App />
            <StorageAlert />
        </ErrorBoundary>
    </React.StrictMode>,
)
