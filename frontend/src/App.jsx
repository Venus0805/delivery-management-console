import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/authContext';
import LoginPage from './pages/LoginPage';

function AppContent() {
  const { user, logout } = useAuth();

  if (!user) return <LoginPage />;

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-[#082f6b]">
        Logged in as {user.name} ({user.role})
      </h1>
      <button
        onClick={logout}
        className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg cursor-pointer"
      >
        Logout
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}