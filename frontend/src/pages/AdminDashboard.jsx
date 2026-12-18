import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
  Navigation,
  Plus,
  LogOut,
  CheckCircle,
  XCircle,
  Package,
  Clock,
  Bike,
  TrendingDown,
} from 'lucide-react';
import api, { API_URL } from '../services/api';
import { useAuth } from '../context/useAuth';
import LiveMap from '../components/LiveMap';
import CreateOrderModal from '../components/CreateOrderModal';

const STATUS_TABS = [
  { key: 'placed', label: 'Placed', color: 'bg-slate-100 text-slate-700' },
  { key: 'accepted', label: 'Accepted', color: 'bg-blue-100 text-[#0a58ca]' },
  { key: 'rider_assigned', label: 'Assigned', color: 'bg-indigo-100 text-indigo-700' },
  { key: 'picked_up', label: 'Picked Up', color: 'bg-amber-100 text-amber-800' },
  { key: 'delivered', label: 'Delivered', color: 'bg-green-100 text-green-700' },
  { key: 'cancelled', label: 'Cancelled', color: 'bg-red-100 text-red-700' },
];

function formatOrderId(id) {
  if (!id) return '';
  return `ORD-${id.slice(0, 4).toUpperCase()}`;
}

function formatDuration(mins) {
  if (!mins || mins <= 0) return '—';
  const rounded = Math.round(mins);
  if (rounded < 60) return `${rounded} min`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [stores, setStores] = useState([]);
  const [riders, setRiders] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [activeTab, setActiveTab] = useState('placed');
  const [selectedRiderId, setSelectedRiderId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [actionError, setActionError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [ordersRes, storesRes, ridersRes, metricsRes] = await Promise.all([
        api.get('/orders'),
        api.get('/operations/stores'),
        api.get('/operations/riders'),
        api.get('/operations/metrics'),
      ]);
      setOrders(ordersRes.data);
      setStores(storesRes.data);
      setRiders(ridersRes.data);
      setMetrics(metricsRes.data);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [ordersRes, storesRes, ridersRes, metricsRes] = await Promise.all([
          api.get('/orders'),
          api.get('/operations/stores'),
          api.get('/operations/riders'),
          api.get('/operations/metrics'),
        ]);
        if (!active) return;
        setOrders(ordersRes.data);
        setStores(storesRes.data);
        setRiders(ridersRes.data);
        setMetrics(metricsRes.data);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      }
    }

    loadInitialData();

    const socket = io(API_URL);

    socket.on('order:created', () => {
      fetchData();
    });

    socket.on('order:updated', () => {
      fetchData();
    });

    socket.on('rider:moved', ({ riderId, lat, lng }) => {
      setRiders((prev) =>
        prev.map((r) => (r.id === riderId ? { ...r, lat, lng } : r))
      );
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [fetchData]);

  const handleStatusChange = async (orderId, nextStatus) => {
    setActionError('');
    try {
      await api.patch(`/orders/${orderId}/status`, { status: nextStatus });
      fetchData();
    } catch (err) {
      setActionError(err.response?.data?.error || 'Action failed');
    }
  };

  const selectedRider = riders.find((r) => r.id === selectedRiderId) || null;
  const filteredOrders = orders.filter((o) => o.status === activeTab);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-beram-gradient text-white shadow-md px-4 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
            <Navigation className="w-5 h-5 text-blue-200" />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">BeRAM Delivery Console</h1>
            <p className="text-xs text-blue-200">Live Operations & Fleet Dispatch</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 bg-white text-[#082f6b] hover:bg-blue-50 px-3.5 py-2 rounded-lg text-sm font-bold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Order
          </button>
          <span className="hidden sm:inline text-xs text-blue-100">
            {user?.name}
          </span>
          <button
            onClick={logout}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 space-y-5 max-w-[1600px] w-full mx-auto">
        {actionError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm flex justify-between items-center">
            <span>{actionError}</span>
            <button onClick={() => setActionError('')} className="font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* KPI Metrics Row */}
        {metrics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-blue-50 text-[#0d6efd]">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold">Active Orders</p>
                <p className="text-xl font-bold text-[#082f6b]">{metrics.activeOrders}</p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-green-50 text-green-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold">Avg Delivery</p>
                <p className="text-xl font-bold text-[#082f6b]">
                  {formatDuration(metrics.avgDeliveryMinutes)}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Bike className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold">Orders / Rider</p>
                <p className="text-xl font-bold text-[#082f6b]">
                  {metrics.avgOrdersPerRider}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-red-50 text-red-600">
                <TrendingDown className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500 font-semibold">Cancel Rate</p>
                <p className="text-xl font-bold text-[#082f6b]">{metrics.cancelRate}%</p>
              </div>
            </div>
          </div>
        )}

        {/* Main Split Grid: Map (Left) + Orders & Rider Inspector (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Live Map Section */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="h-[420px] sm:h-[520px] w-full">
              <LiveMap
                stores={stores}
                riders={riders}
                selectedRider={selectedRider}
                onSelectRider={(r) => setSelectedRiderId(r.id)}
              />
            </div>

            {/* Selected Rider Quick Inspector */}
            {selectedRider && (
              <div className="bg-white rounded-xl border border-blue-200 p-4 shadow-xs">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-bold text-[#082f6b]">
                      {selectedRider.user?.name} — Active Orders ({selectedRider.orders?.length || 0}/2)
                    </h3>
                    <p className="text-xs text-slate-500">
                      {selectedRider.user?.email} • Lat: {selectedRider.lat.toFixed(4)}, Lng: {selectedRider.lng.toFixed(4)}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedRiderId(null)}
                    className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>

                {selectedRider.orders?.length === 0 ? (
                  <p className="text-sm text-green-600 font-semibold">
                    No active orders — ready for auto-assignment.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {selectedRider.orders.map((o) => (
                      <div
                        key={o.id}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <p className="font-bold text-[#082f6b]">
                          {formatOrderId(o.id)} — ₹{o.amount}
                        </p>
                        <p className="text-slate-600">{o.store?.name}</p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-blue-100 text-[#0a58ca] font-semibold">
                          {o.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Orders Grouped by Status */}
          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col max-h-[640px]">
            <div className="p-3 border-b border-slate-200 flex flex-wrap gap-1.5">
              {STATUS_TABS.map((tab) => {
                const count = orders.filter((o) => o.status === tab.key).length;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#0d6efd] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
              {filteredOrders.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-10">
                  No orders in "{activeTab.replace('_', ' ')}".
                </p>
              ) : (
                filteredOrders.slice(0, 40).map((order) => (
                  <div
                    key={order.id}
                    className="p-3 rounded-lg border border-slate-200 hover:border-blue-300 transition bg-slate-50/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#082f6b]">
                          {formatOrderId(order.id)} • ₹{order.amount}
                        </p>
                        <p className="text-xs text-slate-600">{order.store?.name}</p>
                        {order.rider && (
                          <button
                            onClick={() => setSelectedRiderId(order.rider.id)}
                            className="text-xs text-[#0d6efd] font-semibold hover:underline mt-0.5 cursor-pointer"
                          >
                            {order.rider.user?.name} (View on map)
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1.5">
                        {order.status === 'placed' && (
                          <button
                            onClick={() => handleStatusChange(order.id, 'accepted')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Accept
                          </button>
                        )}
                        {['placed', 'accepted'].includes(order.status) && (
                          <button
                            onClick={() => handleStatusChange(order.id, 'cancelled')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {showCreateModal && (
        <CreateOrderModal
          stores={stores}
          onClose={() => setShowCreateModal(false)}
          onCreated={() => {
            setActiveTab('placed');
            fetchData();
          }}
        />
      )}
    </div>
  );
}