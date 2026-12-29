import { useQuery } from '@tanstack/react-query';
import api from '../../services/api.js';

export const practisePath = (programId) => `/learn/programs/${programId}/roleplay`;
export const basicsPath = (programId) => `${practisePath(programId)}#basics`;
export const drillPath = (programId, topicId) => `${practisePath(programId)}/basics/${topicId}`;

/** Practise the basics (backend services/drills): the drills, the learner's results and today's limit. */
export function useDrills(programId, enabled = true) {
  const query = useQuery({
    queryKey: ['drills', programId],
    queryFn: () => api.get(`/learn/programs/${programId}/drills`).then((r) => r.data),
    enabled,
  });
  const usage = query.data?.usage;
  // An admin's preview is not saved and has no limit
  const left = !usage || query.data.preview ? Infinity : Math.max(0, usage.limit - usage.used);
  return { ...query, left, limitText: usage ? `You have done all ${usage.limit} drills for today. More open at midnight (IST).` : '' };
}
