import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoopstockProvider } from './context/LoopstockContext';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const InventoryPage = lazy(() =>
  import('./pages/InventoryPage').then((m) => ({ default: m.InventoryPage })),
);
const ReorderPage = lazy(() =>
  import('./pages/ReorderPage').then((m) => ({ default: m.ReorderPage })),
);
const RescuePage = lazy(() =>
  import('./pages/RescuePage').then((m) => ({ default: m.RescuePage })),
);
const ImpactPage = lazy(() =>
  import('./pages/ImpactPage').then((m) => ({ default: m.ImpactPage })),
);

function RouteFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 text-sm text-[#4A5E44]">
      Loading view...
    </div>
  );
}

export function App() {
  return (
    <LoopstockProvider>
      <BrowserRouter>
        <Layout>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/reorder" element={<ReorderPage />} />
              <Route path="/rescue" element={<RescuePage />} />
              <Route path="/impact" element={<ImpactPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </LoopstockProvider>
  );
}

export default App;
