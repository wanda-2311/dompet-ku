import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { FinanceProvider } from './context/FinanceContext';
import { AppShell } from './components/AppShell';
import { BerandaPage } from './pages/BerandaPage';
import { TransaksiPage } from './pages/TransaksiPage';
import { KalkulatorPage } from './pages/KalkulatorPage';
import { TabunganPage } from './pages/TabunganPage';
import { CicilanPage } from './pages/CicilanPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <FinanceProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<BerandaPage />} />
            <Route path="/transaksi" element={<TransaksiPage />} />
            <Route path="/kalkulator" element={<KalkulatorPage />} />
            <Route path="/tabungan" element={<TabunganPage />} />
            <Route path="/cicilan" element={<CicilanPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
      </FinanceProvider>
    </BrowserRouter>
  );
};

export default App;
