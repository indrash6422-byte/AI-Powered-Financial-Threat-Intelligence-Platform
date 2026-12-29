import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = sessionStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => sessionStorage.getItem('token') || null);
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data.mfa_required) {
        setMfaChallenge({ email: res.data.email, message: res.data.message });
        setLoading(false);
        return { mfaRequired: true };
      }
      
      const { access_token, user_id, name, role } = res.data;
      const userData = { id: user_id, email, name, role };
      sessionStorage.setItem('token', access_token);
      sessionStorage.setItem('user', JSON.stringify(userData));
      setToken(access_token);
      setUser(userData);
      setMfaChallenge(null);
      setLoading(false);
      return { success: true };
    } catch (err) {
      setLoading(false);
      const msg = err.response?.data?.detail || 'Login failed. Please check credentials.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const verifyMfa = async (email, mfa_code) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/auth/verify-mfa', { email, mfa_code });
      const { access_token, user_id, name, role } = res.data;
      const userData = { id: user_id, email, name, role };
      sessionStorage.setItem('token', access_token);
      sessionStorage.setItem('user', JSON.stringify(userData));
      setToken(access_token);
      setUser(userData);
      setMfaChallenge(null);
      setLoading(false);
      return { success: true };
    } catch (err) {
      setLoading(false);
      const msg = err.response?.data?.detail || 'Invalid verification code.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      // Ignore network errors on logout
    } finally {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      setToken(null);
      setUser(null);
      setMfaChallenge(null);
    }
  };

  // Quick biometric & demo authentication without UI flashing
  const demoFastLogin = async (roleName = 'FRAUD_ANALYST') => {
    const credentials = {
      ADMIN: { email: 'admin@finsecure.com', pass: 'AdminSecurePass123!' },
      FRAUD_ANALYST: { email: 'analyst@finsecure.com', pass: 'AnalystPass123!' },
      MANAGER: { email: 'manager@finsecure.com', pass: 'ManagerPass123!' },
      CUSTOMER: { email: 'customer@finsecure.com', pass: 'CustomerPass123!' },
    };
    const cred = credentials[roleName] || credentials.FRAUD_ANALYST;
    setLoading(true);
    setError(null);
    try {
      await api.post('/auth/login', { email: cred.email, password: cred.pass });
      const res = await api.post('/auth/verify-mfa', { email: cred.email, mfa_code: '123456' });
      const { access_token, user_id, name, role } = res.data;
      const userData = { id: user_id, email: cred.email, name, role };
      sessionStorage.setItem('token', access_token);
      sessionStorage.setItem('user', JSON.stringify(userData));
      setToken(access_token);
      setUser(userData);
      setMfaChallenge(null);
      setLoading(false);
      return { success: true };
    } catch (err) {
      setLoading(false);
      const msg = err.response?.data?.detail || 'Biometric verification failed.';
      setError(msg);
      throw new Error(msg);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      mfaChallenge,
      loading,
      error,
      login,
      verifyMfa,
      logout,
      demoFastLogin,
      clearMfaChallenge: () => setMfaChallenge(null),
      hasRole: (roles) => user && roles.includes(user.role)
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
