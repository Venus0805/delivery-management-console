import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import RiderDashboard from './pages/RiderDashboard';

function AppContent() {
  const { user } = useAuth();

  if (!user) return <LoginPage />;
  if (user.role === 'ADMIN') return <AdminDashboard />;
  return <RiderDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}