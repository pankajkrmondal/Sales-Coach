import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '../../../../services/api.js';

const ENDED = ['completed', 'failed', 'unknown'];

/**
 * 6B: follows the AI while it writes one lesson (a job on the server). The job's id is kept in the query cache, so an
 * editor that was closed and opened again still knows that the text is being written.
 * 6F: also for a module ("Ask for changes") and a customer profile, each by its own id. onDone gets the ended job.
 * Returns [writing, follow]: follow(jobId) starts it.
 */
export default function useLessonJob(lessonId, { onDone, onFailed }) {
  const queryClient = useQueryClient();
  const key = ['lesson-job', lessonId];
  const { data: jobId } = useQuery({ queryKey: key, queryFn: () => null, enabled: false, initialData: null, staleTime: Infinity, gcTime: Infinity });
  const follow = (id) => queryClient.setQueryData(key, id);

  const { data: job } = useQuery({
    queryKey: ['job', jobId],
    queryFn: async () => (await api.get(`/admin/jobs/${jobId}`)).data.job,
    enabled: !!jobId,
    refetchInterval: (q) => (ENDED.includes(q.state.data?.state) ? false : 2000),
  });
  const state = jobId ? job?.state : undefined;
  useEffect(() => {
    if (!ENDED.includes(state)) return;
    follow(null);
    if (state === 'completed') onDone(job);
    else onFailed(state === 'failed' ? job.error : '');
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return [!!jobId, follow];
}
