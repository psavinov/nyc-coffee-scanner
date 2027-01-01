/** Stands in for the map library, which needs WebGL. It records what the application asks for. */
import { useEffect, useImperativeHandle, useLayoutEffect, type ReactNode, type Ref } from 'react';
import { vi } from 'vitest';

type Props = Record<string, unknown> & { children?: ReactNode };
interface MapProps extends Props {
  ref?: Ref<unknown>;
  onLoad?: () => void;
  onStyleData?: () => void;
}

export const fakeMap = {
  props: {} as Props,
  layers: new globalThis.Map<string, Props>(),
  sources: new globalThis.Map<string, Props>(),
  images: new Set<string>(),
  easeTo: vi.fn(),
  fitBounds: vi.fn(),
  expansionZoom: vi.fn(async () => 15),
};

const handle = {
  easeTo: (x: unknown) => fakeMap.easeTo(x),
  fitBounds: (...x: unknown[]) => fakeMap.fitBounds(...x),
  getZoom: () => 12,
  getSource: () => ({ getClusterExpansionZoom: fakeMap.expansionZoom }),
  getMap: () => ({
    hasImage: (id: string) => fakeMap.images.has(id),
    addImage: (id: string) => fakeMap.images.add(id),
  }),
};

export function Map({ ref, children, ...props }: MapProps) {
  useLayoutEffect(() => {
    fakeMap.props = props;
  });
  useImperativeHandle(ref, () => handle);
  const { onLoad, onStyleData } = props;
  useEffect(() => {
    onStyleData?.();
    onLoad?.();
    // Once, like a real map.
    // oxlint-disable-next-line react/exhaustive-deps
  }, []);
  return <div data-testid="map">{children}</div>;
}

function useRecord(list: globalThis.Map<string, Props>, props: Props) {
  const id = String(props['id']);
  useEffect(() => {
    list.set(id, props);
    return () => {
      list.delete(id);
    };
  });
}

export function Source({ children, ...props }: Props) {
  useRecord(fakeMap.sources, props);
  return children;
}
export function Layer(props: Props) {
  useRecord(fakeMap.layers, props);
  return null;
}
export const NavigationControl = () => null;
export const AttributionControl = () => null;
