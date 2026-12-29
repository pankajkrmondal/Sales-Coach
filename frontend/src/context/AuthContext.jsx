import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import api, { TOKEN_KEY } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  // The server gave no answer about a saved sign-in: the sign-in stays, and the page offers "Try again"
  const [unreachable, setUnreachable] = useState(false);

  const loadUser = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      setUnreachable(false);
      return;
    }
    setLoading(true);
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      setUnreachable(false);
    } catch (err) {
      // Only a 401 ends the sign-in. A network drop or a server restart does not.
      const ended = err.response?.status === 401;
      if (ended) localStorage.removeItem(TOKEN_KEY);
      setUnreachable(!ended);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const signIn = useCallback(async (path, body) => {
    const res = await api.post(path, body);
    localStorage.setItem(TOKEN_KEY, res.data.token);
    queryClient.clear(); // nothing of an earlier user stays in memory
    setUnreachable(false);
    setUser(res.data.user);
    return res.data.user;
  }, [queryClient]);
  const login = useCallback((email, password) => signIn('/auth/login', { email, password }), [signIn]);
  /** "Forgot password?": the code from the email and a new password. The server answers as for a sign-in. */
  const resetPassword = useCallback((email, code, newPassword) => signIn('/auth/reset-password', { email, code, newPassword }), [signIn]);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  /** Changes the signed-in user's password; clears "must change password". */
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const res = await api.post('/auth/change-password', { currentPassword, newPassword });
    // The server may end every older sign-in, also this one, and send a new one
    if (res.data.token) localStorage.setItem(TOKEN_KEY, res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, unreachable, retry: loadUser, login, logout, changePassword, resetPassword }),
    [user, loading, unreachable, loadUser, login, logout, changePassword, resetPassword],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
