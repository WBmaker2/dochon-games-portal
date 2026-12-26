import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import SchoolAccessGate from './components/SchoolAccessGate.jsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

registerSW({ immediate: true });

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SchoolAccessGate>
      <App />
    </SchoolAccessGate>
  </React.StrictMode>,
);
