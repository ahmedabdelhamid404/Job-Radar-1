import { Route, Routes } from 'react-router-dom'
import { OnboardedRoute, ProtectedRoute } from './auth/ProtectedRoute'
import { Dashboard } from './pages/Dashboard'
import { JobDetail } from './pages/JobDetail'
import { Login } from './pages/Login'
import { Onboarding } from './pages/Onboarding'
import { CVSettings } from './pages/settings/CV'
import { CredentialsSettings } from './pages/settings/Credentials'
import { ProfileSettings } from './pages/settings/Profile'
import { SourcesSettings } from './pages/settings/Sources'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route element={<OnboardedRoute />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/jobs/:jobId" element={<JobDetail />} />
          <Route path="/settings/cv" element={<CVSettings />} />
          <Route path="/settings/credentials" element={<CredentialsSettings />} />
          <Route path="/settings/profile" element={<ProfileSettings />} />
          <Route path="/settings/sources" element={<SourcesSettings />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
