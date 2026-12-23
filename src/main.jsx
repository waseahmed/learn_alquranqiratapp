import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { ProfileProvider } from './contexts/ProfileContext'
import { StudentSessionProvider } from './contexts/StudentSessionContext'
import App from './App.jsx'
import './styles/app.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <StudentSessionProvider>
          <ProfileProvider>
            <App />
          </ProfileProvider>
        </StudentSessionProvider>
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
)
