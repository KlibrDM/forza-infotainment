import L from "leaflet";
import { Marker, useMapEvents } from "react-leaflet";

import { LANDMARKS } from "@/config/landmarks";
import { isInsideImage, imageToLatLng, latLngToImage } from "@/features/map/lib/coords";
import { useNavigationStore } from "@/stores/navigationStore";

const LANDMARK_SIZE = 44;
const landmarkIcon = L.divIcon({
  className: "",
  iconSize: [LANDMARK_SIZE, LANDMARK_SIZE],
  iconAnchor: [LANDMARK_SIZE / 2, LANDMARK_SIZE / 2],
  // A 44 px hit target around a smaller visible dot.
  html: `
    <svg viewBox="0 0 44 44" width="${LANDMARK_SIZE}" height="${LANDMARK_SIZE}" style="filter: drop-shadow(0 1px 2px rgba(0,0,0,.5))">
      <circle cx="22" cy="22" r="10" fill="#f5a524" stroke="white" stroke-width="2.5"/>
    </svg>`,
});

/**
 * On the expanded map: a tap on the map drops a destination pin there; a tap on a landmark (`config/landmarks.ts`)
 * picks that landmark. Leaflet only reports a click when the finger didn't pan, so dragging the map never drops a pin.
 */
export function DestinationPicker() {
  const selectPin = useNavigationStore((s) => s.selectPin);
  const selectLandmark = useNavigationStore((s) => s.selectLandmark);

  useMapEvents({
    click: (e) => {
      const image = latLngToImage(e.latlng);
      if (isInsideImage(image)) selectPin(image);
    },
  });

  return LANDMARKS.map((landmark) => (
    <Marker
      key={landmark.id}
      position={imageToLatLng(landmark.image)}
      icon={landmarkIcon}
      title={landmark.name}
      eventHandlers={{
        click: (e) => {
          L.DomEvent.stopPropagation(e);
          selectLandmark(landmark);
        },
      }}
    />
  ));
}
