import { format, formatDistanceToNow, isToday, isYesterday } from 'date-fns';

export const formatDate = (date, formatStr = 'MMM d, yyyy') => {
  if (!date) return 'N/A';
  return format(new Date(date), formatStr);
};

export const formatDateTime = (date, formatStr = 'MMM d, yyyy HH:mm') => {
  if (!date) return 'N/A';
  return format(new Date(date), formatStr);
};

export const formatRelative = (date) => {
  if (!date) return 'N/A';
  const d = new Date(date);
  if (isToday(d)) return `Today at ${format(d, 'HH:mm')}`;
  if (isYesterday(d)) return `Yesterday at ${format(d, 'HH:mm')}`;
  return formatDistanceToNow(d, { addSuffix: true });
};

export const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'published': return 'emerald';
    case 'scheduled': return 'blue';
    case 'failed': return 'red';
    case 'draft': return 'gray';
    default: return 'gray';
  }
};
