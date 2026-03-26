import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './contexts/LanguageContext';
import { AuthProvider } from './contexts/AuthContext';
import LandingPage from './pages/LandingPage';
import Onboarding from './pages/Onboarding';
import Login from './pages/auth/Login';
import SignUp from './pages/auth/SignUp';
import RiderHome from './pages/RiderHome';
import SeatBooking from './pages/SeatBooking';
import DriverDashboard from './pages/DriverDashboard';
import ExpenseTracker from './pages/ExpenseTracker';
import ManualBooking from './pages/ManualBooking';
import OwnerPortal from './pages/OwnerPortal';
import KalindarPortal from './pages/KalindarPortal';
import DriverProfile from './pages/DriverProfile';
import { Navbar } from './components/Navbar';
import React from 'react';

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <Router>
          <Navbar />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/rider-home" element={<RiderHome />} />
            <Route path="/seat-booking/:tripId" element={<SeatBooking />} />
            <Route path="/driver-dashboard" element={<DriverDashboard />} />
            <Route path="/driver-profile" element={<DriverProfile />} />
            <Route path="/expenses" element={<ExpenseTracker />} />
            <Route path="/manual-booking/:tripId" element={<ManualBooking />} />
            <Route path="/owner-portal" element={<OwnerPortal />} />
            <Route path="/kalindar-portal" element={<KalindarPortal />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </AuthProvider>
    </LanguageProvider>
  );
}
