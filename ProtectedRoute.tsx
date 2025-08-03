// src/components/ProtectedRoute.tsx
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loading from './Loading'; // Use your existing loading component

interface ProtectedRouteProps {
  children: React.ReactNode;
}

// This component protects pages - only shows them if user is logged in
export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  // If user is not logged in, redirect to login page
  useEffect(() => {
    if (!loading && !user) {
      navigate('/login');
    }
  }, [user, loading, navigate]);

  // Still checking if user is logged in
  if (loading) {
    return <Loading rows={5} />;
  }

  // User is not logged in (will redirect)
  if (!user) {
    return null;
  }

  // User is logged in, show the protected content
  return <>{children}</>;
}