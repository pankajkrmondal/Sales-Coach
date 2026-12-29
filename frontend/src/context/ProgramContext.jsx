import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import api from '../services/api.js';

/**
 * The learner's current course, for the sidebar links that need one (My course,
 * Roleplay, Readiness). It is the last course the learner opened (kept across
 * reloads), or their first course. Pages under /learn/programs/:programId set it
 * from the address; lesson and quiz pages call useRememberProgram().
 */
const STORAGE_KEY = 'sc.currentProgram';

const ProgramContext = createContext({ programs: [], programId: null, loading: false, error: null, retry: () => {}, retrying: false, remember: () => {} });

export function ProgramProvider({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [remembered, setRemembered] = useState(() => localStorage.getItem(STORAGE_KEY));

  // Same query key and request as the dashboard, so they share one cached answer
  const { data: programs = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['learn-programs'],
    queryFn: () => api.get('/learn/programs').then((r) => r.data.programs),
    enabled: Boolean(user) && user.status !== 'pending',
  });

  const remember = useCallback((id) => {
    if (!id) return;
    setRemembered((current) => {
      if (current === id) return current;
      localStorage.setItem(STORAGE_KEY, id);
      return id;
    });
  }, []);

  const fromPath = location.pathname.match(/^\/learn\/programs\/([^/]+)/)?.[1];
  useEffect(() => remember(fromPath), [fromPath, remember]);

  const value = useMemo(() => {
    const programId = programs.find((p) => p.id === remembered)?.id ?? programs[0]?.id ?? null;
    return { programs, programId, loading: isLoading, error: programs.length ? null : error, retry: refetch, retrying: isFetching, remember };
  }, [programs, remembered, isLoading, error, refetch, isFetching, remember]);

  return <ProgramContext.Provider value={value}>{children}</ProgramContext.Provider>;
}

export const useCurrentProgram = () => useContext(ProgramContext);

/** Marks a course as the current one once its id is known (lesson and quiz pages). */
export function useRememberProgram(programId) {
  const { remember } = useContext(ProgramContext);
  useEffect(() => remember(programId), [programId, remember]);
}
