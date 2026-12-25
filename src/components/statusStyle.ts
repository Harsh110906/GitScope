import { ActivityStatus } from '../types';

export const statusStyle = (status: ActivityStatus): string => {
  if (status === 'Active') return 'bg-green-400/10 text-green-400 border-green-400/20';
  if (status === 'Quiet') return 'bg-blue-400/10 text-blue-400 border-blue-400/20';
  return 'bg-yellow-400/10 text-yellow-400 border-yellow-400/20';
};
