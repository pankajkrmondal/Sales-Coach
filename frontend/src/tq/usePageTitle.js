import { useEffect } from 'react';

/**
 * D17: the name of the browser tab, "Companies · TrainIQ". A page names it (PageHead does it by itself);
 * the menu frame gives the name of its section for pages that do not ({ frame: true }).
 */
const APP = 'AAPNA AI TrainIQ';
const names = { page: null, frame: null };

function show() {
  const name = names.page?.title ?? names.frame?.title;
  document.title = name ? `${name} · TrainIQ` : APP;
}

export default function usePageTitle(title, { frame = false } = {}) {
  useEffect(() => {
    if (typeof title !== 'string' || !title.trim()) return undefined;
    const slot = frame ? 'frame' : 'page';
    const mine = { title: title.trim() };
    names[slot] = mine;
    show();
    return () => {
      // The next page may have named the tab already
      if (names[slot] !== mine) return;
      names[slot] = null;
      show();
    };
  }, [title, frame]);
}
