import L from "leaflet";

import { MAP_CONFIG } from "@/config/map";
import type { ImagePoint } from "@/lib/map/calibration";

/**
 * Leaflet uses CRS.Simple: 1 map unit == 1 image pixel at zoom 0.
 * Image Y grows downwards while latitude grows upwards, hence the sign flip.
 */
export const imageToLatLng = (p: ImagePoint): L.LatLng => L.latLng(-p.y, p.x);
export const latLngToImage = (ll: L.LatLng): ImagePoint => ({ x: ll.lng, y: -ll.lat });

export const IMAGE_BOUNDS = L.latLngBounds(
  imageToLatLng({ x: 0, y: MAP_CONFIG.height }),
  imageToLatLng({ x: MAP_CONFIG.width, y: 0 }),
);

/** Image centre - initial view until follow mode pans to the car. */
export const IMAGE_CENTER = imageToLatLng({ x: MAP_CONFIG.width / 2, y: MAP_CONFIG.height / 2 });

export const isInsideImage = (p: ImagePoint) =>
  p.x >= 0 && p.y >= 0 && p.x <= MAP_CONFIG.width && p.y <= MAP_CONFIG.height;
