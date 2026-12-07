import React from 'react';
import { createRoot } from 'react-dom/client';
import bridge from '@vkontakte/vk-bridge';
import { AdaptivityProvider, ConfigProvider, AppRoot } from '@vkontakte/vkui';
import '@vkontakte/vkui/dist/vkui.css';
import './styles.css';
import App from './App.jsx';

bridge.send('VKWebAppInit').catch(() => {});
// светлые значки строки состояния и тёмная панель ВК под цвет сланца
bridge.send('VKWebAppSetViewSettings', {
  status_bar_style: 'light',
  action_bar_color: '#161616',
  navigation_bar_color: '#161616',
}).catch(() => {});

// Фирменный стиль тёмный (сланец + золото), поэтому тема всегда тёмная
createRoot(document.getElementById('root')).render(
  <ConfigProvider colorScheme="dark">
    <AdaptivityProvider>
      <AppRoot>
        <App />
      </AppRoot>
    </AdaptivityProvider>
  </ConfigProvider>
);
