import { Alert, Button, Paper, Stack, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import {
  AttributionControl,
  Layer,
  Map,
  NavigationControl,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
} from '@vis.gl/react-maplibre';
import type { GeoJSONSource, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { boundsOf, viewBlocks, visiblePlaces } from '../logic/blocks.ts';
import { useNotes } from '../notes/store.ts';
import type { Borough } from '../data/boroughs.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { useNotice } from '../ui/notice.ts';
import { useTheme } from '../ui/Providers.tsx';
import { PlaceIcon } from '../place/PlaceIcon.tsx';
import { blockLabels, blockPolygons, placePoints } from './features.ts';
import { addIcons, loadIcons, type Images } from './icons.ts';
import { blockLabelLayers, blockLayers, CLUSTER_MAX_ZOOM, placeLayers } from './layers.ts';
import { OUTLINE } from './palette.ts';
import { ANCHOR, fallbackStyle, loadStyle } from './style.ts';
import './worker.ts';

/** The boroughs are long: on a phone their ends must not lie under the title and the closed legend. */
const PHONE_PADDING = { top: 70, bottom: 90, left: 10, right: 10 };

export const PLACE_ZOOM = 16.5;

export function hasWebgl(): boolean {
  try {
    return document.createElement('canvas').getContext('webgl2') !== null;
  } catch {
    return false;
  }
}

/** The southwest end of Brooklyn must not lie under the legend, if there is room beside it. */
const framePadding = (isPhone: boolean, borough: Borough) =>
  isPhone
    ? PHONE_PADDING
    : borough === 'brooklyn' && window.innerWidth >= 1200
      ? { top: 30, bottom: 30, left: 260, right: 30 }
      : 30;

/** Space that the card covers, so that the selected place stays visible. */
const cardPadding = (isPhone: boolean) =>
  isPhone
    ? { top: 70, bottom: Math.round(window.innerHeight * 0.55), left: 20, right: 20 }
    : { top: 20, bottom: 20, left: 20, right: 420 };

export default function CoffeeMap({ isPhone }: { isPhone: boolean }) {
  const { t } = useTranslation();
  const [supported] = useState(hasWebgl);
  if (!supported)
    return (
      <Alert m="xl" mt={80} color="orange" role="alert">
        {t('map.noWebgl')}
      </Alert>
    );
  return <LiveMap isPhone={isPhone} />;
}

function LiveMap({ isPhone }: { isPhone: boolean }) {
  const { t } = useTranslation();
  const model = useModel();
  const theme = useTheme();
  const calm = useReducedMotion();
  const map = useRef<MapRef>(null);
  const filters = useStore((s) => s.filters);
  const showOverlays = useStore((s) => s.showOverlays);
  const showPlaces = useStore((s) => s.showPlaces);
  const placeId = useStore((s) => s.placeId);
  const blockId = useStore((s) => s.blockId);
  const openPlace = useStore((s) => s.openPlace);
  const openBlock = useStore((s) => s.openBlock);
  const notes = useNotes((s) => s.notes);
  const show = useNotice((s) => s.show);

  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [isFallback, setFallback] = useState(false);
  const [icons, setIcons] = useState<Images | null>(null);
  const [ready, setReady] = useState(false);
  const [spot, setSpot] = useState<string[]>([]);

  const switchToFallback = useCallback(() => {
    setFallback((old) => {
      if (!old) {
        setStyle(fallbackStyle());
        show(t('map.fallback'));
      }
      return true;
    });
  }, [show, t]);

  useEffect(() => {
    void loadIcons().then(setIcons);
  }, []);

  useEffect(() => {
    if (isFallback) return;
    let current = true;
    loadStyle(theme).then(
      (s) => current && setStyle(s),
      () => current && switchToFallback(),
    );
    return () => {
      current = false;
    };
  }, [theme, isFallback, switchToFallback]);

  const views = useMemo(() => viewBlocks(model, filters), [model, filters]);
  const polygons = useMemo(() => blockPolygons(views), [views]);
  const labels = useMemo(() => blockLabels(views), [views]);
  const points = useMemo(
    () => placePoints(visiblePlaces(model, filters), new Set(notes.map((n) => n.placeId))),
    [model, filters, notes],
  );
  const bounds = useMemo(() => boundsOf(model.blocks), [model]);

  const place = placeId ? model.placeById.get(placeId) : undefined;
  const block = blockId ? model.blockById.get(blockId) : undefined;
  const marked = useMemo(() => (place ? placePoints([place], new Set()) : null), [place]);

  // Go to the opened place.
  useEffect(() => {
    if (!place || !ready) return;
    const m = map.current;
    m?.easeTo({
      center: [place.location.lon, place.location.lat],
      zoom: Math.max(m.getZoom(), PLACE_ZOOM),
      padding: cardPadding(isPhone),
      duration: calm ? 0 : 800,
    });
  }, [place, ready, calm, isPhone]);

  // Go to the other borough, if no place of it was opened from the notes.
  const shown = useRef(model);
  useEffect(() => {
    if (!ready || shown.current === model) return;
    shown.current = model;
    if (!useStore.getState().placeId)
      map.current?.fitBounds(bounds, {
        padding: framePadding(isPhone, model.borough),
        duration: 0,
      });
  }, [model, bounds, ready, isPhone]);

  // Go to the chosen neighbourhoods, or back to the whole area when the choice is removed.
  const chosen = filters.neighbourhoods;
  const moved = useRef(false);
  const errors = useRef(0);
  useEffect(() => {
    if (!ready || (!chosen.length && !moved.current)) return;
    moved.current = chosen.length > 0;
    const blocks = model.blocks.filter((b) => !chosen.length || chosen.includes(b.neighbourhoodId));
    const [w, s, e, n] = boundsOf(blocks);
    map.current?.fitBounds([w, s, e, n], {
      padding: { top: 40, bottom: 40, left: 40, right: 40 },
      duration: calm ? 0 : 800,
    });
  }, [chosen, ready, model, calm]);

  const putIcons = useCallback(() => {
    const m = map.current?.getMap();
    if (m && icons) addIcons(m, icons);
  }, [icons]);

  const click = (e: MapLayerMouseEvent) => {
    setSpot([]);
    const found = e.features ?? [];
    const cluster = found.find((f) => f.layer.id === 'clusters');
    if (cluster && cluster.geometry.type === 'Point') {
      const center = cluster.geometry.coordinates as [number, number];
      const source = map.current?.getSource('places') as GeoJSONSource | undefined;
      void source
        ?.getClusterExpansionZoom(cluster.properties['cluster_id'] as number)
        .then((zoom) =>
          map.current?.easeTo({ center, zoom: zoom + 0.2, duration: calm ? 0 : 500 }),
        );
      return;
    }
    const places = [
      ...new Set(
        found.filter((f) => f.layer.id === 'places').map((f) => String(f.properties['id'])),
      ),
    ];
    if (places.length === 1) return openPlace(places[0]!);
    if (places.length > 1) return setSpot(places);
    const area = found.find((f) => f.layer.id === 'blocks');
    if (area) openBlock(String(area.properties['id']));
  };

  if (!style || !icons) return null;
  return (
    <>
      <Map
        ref={map}
        mapStyle={style}
        styleDiffing={false}
        initialViewState={{
          bounds,
          fitBoundsOptions: { padding: framePadding(isPhone, model.borough) },
        }}
        maxBounds={[bounds[0] - 0.12, bounds[1] - 0.08, bounds[2] + 0.12, bounds[3] + 0.08]}
        minZoom={10}
        maxZoom={19}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        attributionControl={false}
        interactiveLayerIds={showPlaces ? ['clusters', 'places', 'blocks'] : ['blocks']}
        onClick={click}
        onLoad={() => setReady(true)}
        onStyleData={putIcons}
        onError={() => {
          // Several failures before the first complete picture mean that the provider is down.
          errors.current++;
          if (!ready && errors.current >= 3) switchToFallback();
        }}
        cursor="pointer"
        locale={{
          'NavigationControl.ZoomIn': t('map.zoomIn'),
          'NavigationControl.ZoomOut': t('map.zoomOut'),
          'AttributionControl.ToggleAttribution': t('map.attribution'),
          'Map.Title': t('map.label', { borough: t(`borough.${model.borough}`) }),
        }}
      >
        <AttributionControl position="bottom-right" compact={false} />
        <NavigationControl position="bottom-right" showCompass={false} />
        <Source id="blocks" type="geojson" data={polygons}>
          {blockLayers(theme, showOverlays).map((l) => (
            <Layer key={l.id} {...l} />
          ))}
          {block && (
            <Layer
              id="selected-block"
              type="line"
              beforeId={ANCHOR}
              filter={['==', ['get', 'id'], block.id]}
              paint={{
                'line-color': OUTLINE[theme].inner,
                'line-width': 4,
                'line-dasharray': [2, 1],
              }}
            />
          )}
        </Source>
        {showOverlays && !isFallback && !showPlaces && (
          <Source id="block-labels" type="geojson" data={labels}>
            {blockLabelLayers(theme).map((l) => (
              <Layer key={l.id} {...l} />
            ))}
          </Source>
        )}
        {showPlaces && (
          <Source
            id="places"
            type="geojson"
            data={points}
            cluster
            clusterMaxZoom={CLUSTER_MAX_ZOOM}
            clusterRadius={45}
          >
            {placeLayers(theme, !isFallback).map((l) => (
              <Layer key={l.id} {...l} />
            ))}
          </Source>
        )}
        {marked && (
          <Source id="selected-place" type="geojson" data={marked}>
            <Layer
              id="selected-ring"
              type="circle"
              paint={{
                'circle-radius': 24,
                'circle-color': OUTLINE[theme].inner,
                'circle-opacity': 0.25,
                'circle-stroke-width': 3,
                'circle-stroke-color': OUTLINE[theme].inner,
              }}
            />
            <Layer
              id="selected-icon"
              type="symbol"
              layout={{
                'icon-image': ['concat', 'place-', ['get', 'type']],
                'icon-allow-overlap': true,
                'icon-ignore-placement': true,
              }}
            />
          </Source>
        )}
      </Map>
      {spot.length > 0 && (
        <Paper
          className="spot"
          shadow="lg"
          radius="md"
          withBorder
          p="sm"
          role="group"
          aria-label={t('map.sameSpot')}
        >
          <Text fw={600} size="sm" mb="xs">
            {t('map.sameSpot')}
          </Text>
          <Stack gap={4}>
            {spot.map((id) => {
              const p = model.placeById.get(id)!;
              return (
                <Button
                  key={id}
                  variant="subtle"
                  justify="flex-start"
                  leftSection={<PlaceIcon type={p.type} />}
                  onClick={() => {
                    setSpot([]);
                    openPlace(id);
                  }}
                >
                  {p.name}
                </Button>
              );
            })}
          </Stack>
        </Paper>
      )}
    </>
  );
}
