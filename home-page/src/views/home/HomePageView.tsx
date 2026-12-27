import React from 'react';
import { DesktopView } from './DesktopView';
import { useHomePageController } from './useHomePageController';

export const HomePageView: React.FC = () => (
  <DesktopView controller={useHomePageController()} />
);
