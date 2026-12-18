import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { Bike, LogOut, MapPin, Store, PackageCheck, CheckCircle2 } from 'lucide-react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import api, { API_URL } from '../services/api';
import { useAuth } from '../context/useAuth';

function formatOrderId(id) {
  if (!id) return '';
  return `ORD-${id.slice(0, 4).toUpperCase()}`;
}

const riderPin = L.divIcon({
  className: 'rider-self-pin',
  html: `<div style="
    background:#0d6efd;
    color:white;
    width:28px;
    height:28px;
    border-radius:9999px;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:700;
    font-size:11px;
    border:2px solid white;
    box-shadow:0 2px 8px rgba(0,0,0,0.4);
  ">You</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

const storePin = L.divIcon({
  className: 'rider-store-pin',
  html: `<div style="
    background:#082f6b;
    color:white;
    width:24px;
    height:24px;
    border-radius:6px;
    display:flex;
    align-items:center;
    justify-content:center;
    font-weight:700;
    font-size:11px;
    border:2px solid white;
    box-shadow:0 2px 6px rgba(0,0,0,0.3);
  ">S</div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const customerPin = L.divIcon({
  className: 'rider-customer-pin',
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

function FollowRider({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.panTo(center, { animate: true, duration: 0.5 });
    }
  }, [center, map]);
  return null;
}

export default function RiderDashboard() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [riderPos, setRiderPos] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders');
      setOrders(res.data);
      const withRider = res.data.find((o) => o.rider?.lat && o.rider?.lng);
      if (withRider) {
        setRiderPos({
          id: withRider.rider.id,
          lat: withRider.rider.lat,
          lng: withRider.rider.lng,
        });
      }
    } catch (err) {
      console.error('Failed to fetch rider orders:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialOrders() {
      try {
        const res = await api.get('/orders');
        if (!active) return;
        setOrders(res.data);
        const withRider = res.data.find((o) => o.rider?.lat && o.rider?.lng);
        if (withRider) {
          setRiderPos({
            id: withRider.rider.id,
            lat: withRider.rider.lat,
            lng: withRider.rider.lng,
          });
        }
      } catch (err) {
        console.error('Failed to fetch rider orders:', err);
      }
    }

    loadInitialOrders();

    const socket = io(API_URL);
    socket.on('order:updated', () => fetchOrders());
    socket.on('rider:moved', ({ riderId, lat, lng }) => {
      setRiderPos((prev) => {
        if (prev && prev.id === riderId) {
          return { ...prev, lat, lng };
        }
        return prev;
      });
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [fetchOrders]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setActionError('');
    setUpdatingId(orderId);
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      await fetchOrders();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Failed to update order status');
    } finally {
      setUpdatingId(null);
    }
  };

  const activeOrders = orders.filter((o) =>
    ['rider_assigned', 'picked_up'].includes(o.status)
  );
  const completedOrders = orders.filter((o) => o.status === 'delivered');

  const mapCenter = riderPos
    ? [riderPos.lat, riderPos.lng]
    : activeOrders[0]?.store
    ? [activeOrders[0].store.lat, activeOrders[0].store.lng]
    : [21.1458, 79.0882];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-beram-gradient text-white px-4 py-3 flex items-center justify-between shadow">
        <div className="flex items-center gap-2.5">
          <Bike className="w-6 h-6 text-blue-200" />
          <div>
            <h1 className="font-bold text-base leading-tight">{user?.name}</h1>
            <p className="text-xs text-blue-200">BeRAM Rider Portal</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="p-2 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
          title="Logout"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </header>

      <main className="p-4 max-w-2xl w-full mx-auto space-y-5">
        {actionError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex justify-between items-center">
            <span>{actionError}</span>
            <button onClick={() => setActionError('')} className="font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Live Personal Route Map */}
        {activeOrders.length > 0 && (
          <section className="h-[260px] w-full rounded-xl overflow-hidden border border-slate-200 shadow-xs">
            <MapContainer
              center={mapCenter}
              zoom={13}
              className="h-full w-full z-0"
              scrollWheelZoom={false}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {riderPos && (
                <>
                  <FollowRider center={[riderPos.lat, riderPos.lng]} />
                  <Marker position={[riderPos.lat, riderPos.lng]} icon={riderPin}>
                    <Popup>Your Live Location</Popup>
                  </Marker>
                </>
              )}

              {activeOrders.map((order) => {
                const headingToStore = order.status === 'rider_assigned';
                const target = headingToStore
                  ? [order.store.lat, order.store.lng]
                  : [order.customerLat, order.customerLng];

                return (
                  <div key={order.id}>
                    <Marker
                      position={[order.store.lat, order.store.lng]}
                      icon={storePin}
                    >
                      <Popup>Pickup: {order.store.name}</Popup>
                    </Marker>
                    <Marker
                      position={[order.customerLat, order.customerLng]}
                      icon={customerPin}
                    >
                      <Popup>Drop-off: {formatOrderId(order.id)}</Popup>
                    </Marker>
                    {riderPos && (
                      <Polyline
                        positions={[[riderPos.lat, riderPos.lng], target]}
                        pathOptions={{
                          color: headingToStore ? '#0d6efd' : '#16a34a',
                          weight: 3,
                          dashArray: '6, 6',
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </MapContainer>
          </section>
        )}

        <section>
          <h2 className="font-bold text-[#082f6b] mb-3">
            Active Deliveries ({activeOrders.length}/2)
          </h2>
          {activeOrders.length === 0 ? (
            <div className="bg-white rounded-xl p-6 text-center border border-slate-200 text-slate-500 text-sm">
              No active deliveries right now. You are ready for new assignments.
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-xl p-4 border border-blue-200 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#082f6b]">
                      {formatOrderId(order.id)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-[#0a58ca] text-xs font-bold">
                      {order.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#082f6b]" />
                    <span>Pickup: {order.store?.name}</span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-red-500" />
                    <span>
                      Drop: {order.customerLat.toFixed(4)}, {order.customerLng.toFixed(4)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <p className="text-sm font-bold text-green-700">₹{order.amount}</p>

                    {order.status === 'rider_assigned' && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'picked_up')}
                        disabled={updatingId === order.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0d6efd] hover:bg-[#0a58ca] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer transition"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        {updatingId === order.id ? 'Updating...' : 'Mark Picked Up'}
                      </button>
                    )}

                    {order.status === 'picked_up' && (
                      <button
                        onClick={() => handleStatusUpdate(order.id, 'delivered')}
                        disabled={updatingId === order.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {updatingId === order.id ? 'Updating...' : 'Mark Delivered'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="font-bold text-[#082f6b] mb-3">
            Completed History ({completedOrders.length})
          </h2>
          <div className="space-y-2">
            {completedOrders.slice(0, 15).map((order) => (
              <div
                key={order.id}
                className="bg-white rounded-lg p-3 border border-slate-200 flex items-center justify-between text-sm"
              >
                <div>
                  <p className="font-semibold text-[#495057]">
                    {formatOrderId(order.id)} — {order.store?.name}
                  </p>
                  <p className="text-xs text-slate-400">₹{order.amount}</p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-semibold">
                  delivered
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}