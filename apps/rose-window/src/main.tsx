import { mountApp } from '@x10/shared/runtime';
import {
  FileText,
  FlaskConical,
  Hammer,
  Info,
  Layers,
  Sun,
  SunDim,
} from 'lucide-react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <SunDim key="window" />,
  <Hammer key="bench" />,
  <Layers key="came" />,
  <Sun key="sunlight" />,
  <FlaskConical key="light-table" />,
  <FileText key="cartoon" />,
  <Info key="about" />,
];

mountApp(
  {
    ...config,
    nav: config.nav.map((item, idx) => ({ ...item, icon: ICONS[idx] })),
  },
  <App />,
);
