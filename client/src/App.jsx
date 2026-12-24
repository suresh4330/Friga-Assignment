import { Navigate, Route, Routes } from 'react-router';
import AppFrame from './components/AppFrame.jsx';
import RequireSignIn from './components/RequireSignIn.jsx';
import SessionProvider from './components/SessionProvider.jsx';
import ToastProvider from './components/ToastProvider.jsx';
import ChangesPage from './pages/ChangesPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import IncidentPage from './pages/IncidentPage.jsx';
import IncidentsPage from './pages/IncidentsPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ServicePage from './pages/ServicePage.jsx';
import ServicesPage from './pages/ServicesPage.jsx';
import SignInPage from './pages/SignInPage.jsx';

export default function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <Routes>
          <Route path="/signin" element={<SignInPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<RequireSignIn />}>
            <Route element={<AppFrame />}>
              <Route index element={<Navigate to="/incidents" replace />} />
              <Route path="/incidents" element={<IncidentsPage />} />
              <Route path="/incidents/:id" element={<IncidentPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/services/:id" element={<ServicePage />} />
              <Route path="/changes" element={<ChangesPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </SessionProvider>
    </ToastProvider>
  );
}
