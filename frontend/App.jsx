import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import Backdrop from './components/ui/Backdrop';
import DashboardLayout from './layouts/DashboardLayout';
import Landing from './pages/Landing';
import { Forgot, Login, ResetPassword, Signup, VerifyEmail } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Spotlight from './pages/Spotlight';
import Rooms from './pages/Rooms';
import Debate from './pages/Debate';
import Interview from './pages/Interview';
import Analysis from './pages/Analysis';
import Progress from './pages/Progress';
import Leaderboard from './pages/Leaderboard';
import Friends from './pages/Friends';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';

function Splash() {
  return <div className="auth-wrap"><div className="glass center" style={{ padding: '2rem 3rem' }} role="status"><div className="stat-value grad-text">Fluento</div><p className="muted small mt-1">Loading your account...</p></div></div>;
}

function Protected({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Splash />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function Guest({ children }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Splash />;
  if (isAuthenticated) return <Navigate to="/app" replace />;
  return children;
}

function JoinRedirect() {
  const { code } = useParams();
  return <Navigate to={`/app/rooms?code=${encodeURIComponent(code || '')}`} replace />;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <Backdrop />
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Guest><Login /></Guest>} />
        <Route path="/signup" element={<Guest><Signup /></Guest>} />
        <Route path="/forgot-password" element={<Guest><Forgot /></Guest>} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/join/:code" element={<JoinRedirect />} />
        <Route path="/app" element={<Protected><DashboardLayout /></Protected>}>
          <Route index element={<Dashboard />} />
          <Route path="practice" element={<Spotlight />} />
          <Route path="rooms" element={<Rooms />} />
          <Route path="debate" element={<Debate />} />
          <Route path="interview" element={<Interview />} />
          <Route path="analysis" element={<Analysis />} />
          <Route path="progress" element={<Progress />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="friends" element={<Friends />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
