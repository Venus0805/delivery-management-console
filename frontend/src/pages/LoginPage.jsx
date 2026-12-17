import { useState } from 'react';
import { useAuth } from '../context/authContext';
import { Navigation, ShieldCheck, Bike } from 'lucide-react';

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role) => {
    setEmail(role === 'ADMIN' ? 'admin@beram.com' : 'rider1@beram.com');
    setPassword('password123');
    setError('');
  };

  return (
    <div className="min-h-screen bg-beram-gradient flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-[#082f6b] px-8 py-6 text-white text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white/15 mb-3">
            <Navigation className="w-6 h-6 text-blue-200" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">BeRAM</h1>
          <p className="text-sm text-blue-200 mt-1">
            Delivery Operations Console
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-[#495057] mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@beram.com"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#495057] mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0d6efd]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-[#0d6efd] hover:bg-[#0a58ca] text-white font-semibold transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs text-slate-500 text-center mb-3 uppercase tracking-wider font-semibold">
              Quick Demo Logins
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => fillDemo('ADMIN')}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0a58ca] text-xs font-semibold transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" /> Admin Demo
              </button>
              <button
                type="button"
                onClick={() => fillDemo('RIDER')}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#495057] text-xs font-semibold transition cursor-pointer"
              >
                <Bike className="w-4 h-4" /> Rider Demo
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}