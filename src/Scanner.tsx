import { Center, Loader } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Compare } from './compare/Compare.tsx';
import { OpenCompare } from './compare/CompareButtons.tsx';
import { Legend } from './map/Legend.tsx';
import { MyNotes } from './notes/MyNotes.tsx';
import { Contact } from './panel/Contact.tsx';
import { Menu } from './panel/Menu.tsx';
import { Sources } from './panel/Sources.tsx';
import { BlockList } from './place/BlockList.tsx';
import { BlockSummary } from './place/BlockSummary.tsx';
import { PlaceCard } from './place/PlaceCard.tsx';
import { useModel } from './state/context.ts';
import { useStore } from './state/store.ts';
import { NoticeArea } from './ui/NoticeArea.tsx';

/** The map library is large, so the menu appears before it. */
const CoffeeMap = lazy(() => import('./map/CoffeeMap.tsx'));

export function Scanner() {
  const { t } = useTranslation();
  const model = useModel();
  const isPhone = useMediaQuery('(max-width: 48em)', undefined, { getInitialValueInEffect: false });
  const savedOpen = useStore((s) => s.menuOpen);
  const setMenuOpen = useStore((s) => s.setMenuOpen);
  // On phones the menu covers the map, so it starts closed.
  const [phoneOpen, setPhoneOpen] = useState(false);
  const showOverlays = useStore((s) => s.showOverlays);
  const place = useStore((s) => (s.placeId ? model.placeById.get(s.placeId) : undefined));
  const block = useStore((s) => (s.blockId ? model.blockById.get(s.blockId) : undefined));
  // A card that was opened from a list would be under the menu.
  if (phoneOpen && (place ?? block)) setPhoneOpen(false);
  const hasWindow = useStore((s) => s.dialog !== null);

  return (
    <div className="app">
      <Menu
        isPhone={isPhone}
        open={isPhone ? phoneOpen : savedOpen}
        onChange={isPhone ? setPhoneOpen : setMenuOpen}
      />
      <main
        className="map-area"
        inert={hasWindow}
        aria-label={t('map.label', { borough: t(`borough.${model.borough}`) })}
      >
        <Suspense
          fallback={
            <Center h="100%">
              <Loader aria-label={t('common.loading')} />
            </Center>
          }
        >
          <CoffeeMap isPhone={isPhone} />
        </Suspense>
        <div className="corner">
          <OpenCompare onMap />
          {showOverlays && <Legend key={String(isPhone)} isPhone={isPhone} />}
        </div>
        {place && <PlaceCard key={place.id} place={place} isPhone={isPhone} />}
        {block && <BlockSummary block={block} isPhone={isPhone} />}
      </main>
      <Contact />
      <Sources />
      <BlockList />
      <MyNotes />
      <Compare isPhone={isPhone} />
      <NoticeArea />
    </div>
  );
}
