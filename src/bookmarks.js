import { useEffect, useState, useCallback } from 'react';
import bridge from '@vkontakte/vk-bridge';

// Избранное хранится в хранилище VK (VKWebAppStorage) — привязано к пользователю
// и не теряется между устройствами. Вне ВК работает только в памяти.
const KEY = 'bookmarks';

export function useBookmarks() {
  const [ids, setIds] = useState([]);

  useEffect(() => {
    bridge
      .send('VKWebAppStorageGet', { keys: [KEY] })
      .then((r) => {
        const raw = r.keys?.[0]?.value;
        if (raw) setIds(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  const toggle = useCallback((id) => {
    setIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      bridge.send('VKWebAppStorageSet', { key: KEY, value: JSON.stringify(next) }).catch(() => {});
      return next;
    });
  }, []);

  return { ids, toggle, has: (id) => ids.includes(id) };
}
