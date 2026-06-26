import { Route, Routes } from 'react-router-dom'
import { OnboardedRoute, ProtectedRoute } from './auth/ProtectedRoute'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Onboarding } from './pages/Onboarding'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<OnboardedRoute />}>
          <Route path="/" element={<Dashboard />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
