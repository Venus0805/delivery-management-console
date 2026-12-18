import { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';

function formatOrderId(id) {
  if (!id) return '';
  return `ORD-${id.slice(0, 4).toUpperCase()}`;
}

// Custom lightweight HTML icon for Stores
const storeIcon = L.divIcon({
  className: 'custom-store-icon',
  html: `<div style="
    background:#082f6b;
    color:white;
    width:26px;
    height:26px;
    border-radius:6px;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:700;
    font-size:12px;
    border:2px solid white;
    box-shadow:0 2px 6px rgba(0,0,0,0.35);
  ">S</div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

// Custom HTML icon for Riders (changes color if rider is at 2/2 cap)
function getRiderIcon(rider, isSelected) {
  const activeCount = rider.orders?.length || 0;
  const bg =
    activeCount >= 2 ? '#d97706' : activeCount === 1 ? '#0d6efd' : '#16a34a';
  const shortLabel = rider.user?.name?.replace('Rider ', 'R') || 'R';
  const border = isSelected ? '3px solid #facc15' : '2px solid white';

  return L.divIcon({
    className: 'custom-rider-icon',
    html: `<div style="
      background:${bg};
      color:white;
      width:30px;
      height:30px;
      border-radius:9999px;
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:700;
      font-size:11px;
      border:${border};
      box-shadow:0 2px 8px rgba(0,0,0,0.4);
      transition:all 0.2s ease;
    ">${shortLabel}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

// Custom HTML icon for Customer drop-off pin
const customerIcon = L.divIcon({
  className: 'custom-customer-icon',
  html: `<div style="
    background:#dc2626;
    color:white;
    width:20px;
    height:20px;
    border-radius:9999px;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:700;
    font-size:10px;
    border:2px solid white;
    box-shadow:0 2px 6px rgba(0,0,0,0.3);
  ">C</div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

// Auto-center helper when user clicks a rider from the list
function MapFocus({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.panTo(center, { animate: true, duration: 0.6 });
    }
  }, [center, map]);
  return null;
}

export default function LiveMap({
  stores = [],
  riders = [],
  selectedRider,
  onSelectRider,
}) {
  // Default center: Nagpur city center (matching our seeded stores)
  const defaultCenter = [21.1458, 79.0882];
  const focusCenter = selectedRider
    ? [selectedRider.lat, selectedRider.lng]
    : null;

  return (
    <div className="relative h-full w-full rounded-xl overflow-hidden border border-slate-200 shadow-sm">
      <MapContainer
        center={defaultCenter}
        zoom={12}
        className="h-full w-full z-0"
        scrollWheelZoom
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {focusCenter && <MapFocus center={focusCenter} />}

        {/* Store Markers */}
        {stores.map((store) => (
          <Marker
            key={store.id}
            position={[store.lat, store.lng]}
            icon={storeIcon}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-[#082f6b]">{store.name}</p>
                <p className="text-slate-600">{store.address}</p>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Live Rider Markers */}
        {riders.map((rider) => {
          const isSelected = selectedRider?.id === rider.id;
          const activeOrders = rider.orders || [];

          return (
            <div key={rider.id}>
              <Marker
                position={[rider.lat, rider.lng]}
                icon={getRiderIcon(rider, isSelected)}
                eventHandlers={{
                  click: () => onSelectRider?.(rider),
                }}
              >
                <Popup>
                  <div className="text-xs min-w-[160px]">
                    <p className="font-bold text-[#082f6b]">
                      {rider.user?.name} ({activeOrders.length}/2 orders)
                    </p>
                    <p className="text-slate-500 mb-1">{rider.user?.email}</p>
                    {activeOrders.length === 0 ? (
                      <p className="text-green-600 font-semibold">Available</p>
                    ) : (
                      <ul className="space-y-1 mt-1 border-t pt-1">
                        {activeOrders.map((o) => (
                          <li key={o.id} className="text-slate-700">
                            <span className="font-semibold">
                              {formatOrderId(o.id)}
                            </span>{' '}
                            — {o.status.replace('_', ' ')}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </Popup>
              </Marker>

              {/* Show route lines & customer pin when a rider is selected */}
              {isSelected &&
                activeOrders.map((order) => {
                  const headingToStore = order.status === 'rider_assigned';
                  const target = headingToStore
                    ? [order.store.lat, order.store.lng]
                    : [order.customerLat, order.customerLng];

                  return (
                    <div key={order.id}>
                      <Polyline
                        positions={[[rider.lat, rider.lng], target]}
                        pathOptions={{
                          color: headingToStore ? '#0d6efd' : '#16a34a',
                          weight: 3,
                          dashArray: '6, 6',
                        }}
                      />
                      <Marker
                        position={[order.customerLat, order.customerLng]}
                        icon={customerIcon}
                      >
                        <Popup>
                          <div className="text-xs">
                            <p className="font-bold text-red-600">
                              Customer Drop-off
                            </p>
                            <p>{formatOrderId(order.id)}</p>
                            <p>Amount: ₹{order.amount}</p>
                          </div>
                        </Popup>
                      </Marker>
                    </div>
                  );
                })}
            </div>
          );
        })}
      </MapContainer>

      {/* Compact Legend */}
      <div className="absolute bottom-3 left-3 z-[400] bg-white/95 backdrop-blur px-3 py-2 rounded-lg shadow border border-slate-200 text-[11px] flex items-center gap-3">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#082f6b]" /> Store
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-green-600" /> Free (0/2)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0d6efd]" /> Busy (1/2)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Full (2/2)
        </span>
      </div>
    </div>
  );
}