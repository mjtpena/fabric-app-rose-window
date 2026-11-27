import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { BenchPage } from './pages/BenchPage';
import { CamePage } from './pages/CamePage';
import { CartoonPage } from './pages/CartoonPage';
import { HomePage } from './pages/HomePage';
import { LightTablePage } from './pages/LightTablePage';
import { SunlightPage } from './pages/SunlightPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/bench" element={<BenchPage />} />
      <Route path="/came" element={<CamePage />} />
      <Route path="/sunlight" element={<SunlightPage />} />
      <Route path="/light-table" element={<LightTablePage />} />
      <Route path="/cartoon" element={<CartoonPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
