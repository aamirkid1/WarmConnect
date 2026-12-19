
"use client";

import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Coordinates } from "@/types/delivery";

interface DeliveryMapProps {
  pickupCoordinates: Coordinates;
  deliveryCoordinates: Coordinates;
  pickupLocation: string;
  deliveryLocation: string;
}

const pickupIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const deliveryIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

export default function DeliveryMap({
  pickupCoordinates,
  deliveryCoordinates,
  pickupLocation,
  deliveryLocation,
}: DeliveryMapProps) {
  const pickupPosition: [number, number] = [
    pickupCoordinates.latitude,
    pickupCoordinates.longitude,
  ];

  const deliveryPosition: [number, number] = [
    deliveryCoordinates.latitude,
    deliveryCoordinates.longitude,
  ];

  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-[#172B4D]">Delivery Route</h3>

      <div className="h-64 overflow-hidden rounded-xl border border-slate-200">
        <MapContainer
          bounds={[pickupPosition, deliveryPosition]}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <Marker position={pickupPosition} icon={pickupIcon}>
            <Popup>Pickup: {pickupLocation}</Popup>
          </Marker>

          <Marker position={deliveryPosition} icon={deliveryIcon}>
            <Popup>Destination: {deliveryLocation}</Popup>
          </Marker>

        </MapContainer>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-blue-600" />
          Collection Centre
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-red-600" />
          Shelter / Destination
        </span>
      </div>
    </div>
  );
}
