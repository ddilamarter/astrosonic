import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import Showroom from './showroom/Showroom.jsx';
import '../styles/main.css';

const isShowroomRoute = () =>
  /showroom/i.test(window.location.pathname) ||
  /showroom/i.test(window.location.hash) ||
  /showroom/i.test(window.location.search);

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      {isShowroomRoute() ? (
        <div data-slot="showroom-root" style={{ width: '100vw', height: '100vh', overflow: 'auto', background: '#06080d' }}>
          <Showroom />
        </div>
      ) : (
        <App />
      )}
    </React.StrictMode>
  );
}

