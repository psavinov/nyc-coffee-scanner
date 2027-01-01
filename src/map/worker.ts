import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

/** A file of the site instead of a blob, so that the security policy can stay strict. */
setWorkerUrl(workerUrl);
