import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import './styles/base.css';
import './styles/forms.css';
import './styles/frame.css';
import './styles/incidents.css';
import './styles/incident.css';
import './styles/timeline.css';
import './styles/services.css';
import './styles/changes.css';
import './styles/dashboard.css';
import './styles/account.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
