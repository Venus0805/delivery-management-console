import { useState } from 'react';
import { X, MapPin } from 'lucide-react';
import api from '../services/api';

export default function CreateOrderModal({ stores, onClose, onCreated }) {
  const defaultStore = stores[0] || null;
  const [storeId, setStoreId] = useState(defaultStore?.id || '');
  const [customerLat, setCustomerLat] = useState(
    defaultStore ? (defaultStore.lat + 0.012).toFixed(5) : '12.9716'
  );
  const [customerLng, setCustomerLng] = useState(
    defaultStore ? (defaultStore.lng + 0.012).toFixed(5) : '77.5946'
  );
  const [amount, setAmount] = useState('450');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleStoreChange = (id) => {
    setStoreId(id);
    const s = stores.find((item) => item.id === id);
    if (s) {
      setCustomerLat((s.lat + (Math.random() - 0.5) * 0.03).toFixed(5));
      setCustomerLng((s.lng + (Math.random() - 0.5) * 0.03).toFixed(5));
    }
  };

  const randomizeLocation = () => {
    const s = stores.find((item) => item.id === storeId);
    if (!s) return;
    setCustomerLat((s.lat + (Math.random() - 0.5) * 0.035).toFixed(5));
    setCustomerLng((s.lng + (Math.random() - 0.5) * 0.035).toFixed(5));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/orders', {
        storeId,
        customerLat: Number(customerLat),
        customerLng: Number(customerLng),
        amount: Number(amount),
      });
      onCreated?.(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-[#082f6b] text-white px-6 py-4 flex items-center justify-between">
          <h3 className="font-bold text-lg">Create New Order</h3>
          <button
            onClick={onClose}
            className="text-blue-200 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#495057] mb-1">
              Store
            </label>
            <select
              value={storeId}
              onChange={(e) => handleStoreChange(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-[#495057] mb-1">
                Customer Lat
              </label>
              <input
                type="number"
                step="any"
                required
                value={customerLat}
                onChange={(e) => setCustomerLat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#495057] mb-1">
                Customer Lng
              </label>
              <input
                type="number"
                step="any"
                required
                value={customerLng}
                onChange={(e) => setCustomerLng(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={randomizeLocation}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0d6efd] hover:text-[#0a58ca] cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" /> Randomize nearby drop-off location
          </button>

          <div>
            <label className="block text-sm font-semibold text-[#495057] mb-1">
              Order Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[#0d6efd] hover:bg-[#0a58ca] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Creating...' : 'Create Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}