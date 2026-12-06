import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, configureApiHandlers } from './api.js';

const StoreContext = createContext(null);

export function navigate(hashPath) {
  const normalized = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}

export function StoreProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [ipTypes, setIpTypes] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message, tone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => removeToast(id), 4500);
    },
    [removeToast]
  );

  useEffect(() => {
    configureApiHandlers({
      onUnauthorized: () => {
        setUser(null);
        setIpTypes([]);
        setStatuses([]);
        navigate('/login');
      },
      onPasswordChangeRequired: () => {
        navigate('/change-password');
      },
      onErrorToast: (msg) => addToast(msg, 'error')
    });
  }, [addToast]);

  const refreshIpTypes = useCallback(async () => {
    try {
      const data = await api('/api/ip-types', { suppressErrorToast: true });
      setIpTypes(data.ip_types || []);
      setStatuses(data.statuses || []);
      return data.ip_types || [];
    } catch {
      return [];
    }
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const data = await api('/api/auth/me', { suppressErrorToast: true });
      setUser(data.user);
      if (data.user && !data.user.must_change_pw) {
        refreshIpTypes();
      }
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setAuthChecked(true);
    }
  }, [refreshIpTypes]);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST', suppressErrorToast: true });
    } catch {
      // Ignore logout error and clear local state anyway
    }
    setUser(null);
    setIpTypes([]);
    setStatuses([]);
    navigate('/login');
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    if (user && !user.must_change_pw && ipTypes.length === 0) {
      refreshIpTypes();
    }
  }, [user, ipTypes.length, refreshIpTypes]);

  return (
    <StoreContext.Provider
      value={{
        user,
        setUser,
        authChecked,
        ipTypes,
        statuses,
        refreshIpTypes,
        refreshMe,
        logout,
        toasts,
        addToast,
        removeToast
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside StoreProvider');
  return ctx;
}
