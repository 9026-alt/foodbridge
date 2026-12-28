import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Circle } from 'lucide-react';
import { notificationService } from '../../services/notificationService';
import { getApiErrorMessage } from '../../services/api';
import { useToast } from '../../hooks/useToast';
import { PageHeader } from '../../components/ui/Avatar';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatRelativeTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export function NotificationsPage() {
  const toast = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await notificationService.list({ unreadOnly, limit: 50 });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setLoading(false);
    }
  }, [unreadOnly]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not mark all notifications as read.'));
    }
  };

  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Account updates, verification decisions, and future pickup alerts."
        badge={
          unreadCount > 0 ? (
            <Badge variant="brand" dot>
              {unreadCount} unread
            </Badge>
          ) : null
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant={unreadOnly ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setUnreadOnly((v) => !v)}
            >
              {unreadOnly ? 'Showing unread' : 'Filter unread'}
            </Button>
            {unreadCount > 0 && (
              <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <Card className="divide-y divide-surface-border">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2 p-5">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-3.5 w-full max-w-lg" />
            </div>
          ))}
        </Card>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'No unread notifications' : 'Your inbox is empty'}
          description={
            unreadOnly
              ? 'You are all caught up on alerts.'
              : 'Verification updates and platform notices will appear here.'
          }
        />
      ) : (
        <Card className="divide-y divide-surface-border overflow-hidden">
          {notifications.map((item) => (
            <div
              key={item.id}
              className={cn(
                'flex items-start gap-4 px-6 py-4 transition-colors',
                !item.isRead && 'bg-brand-50/40'
              )}
            >
              <div className="mt-1.5 shrink-0">
                <Circle
                  className={cn(
                    'h-2.5 w-2.5',
                    item.isRead
                      ? 'fill-slate-200 text-slate-200'
                      : 'fill-brand-600 text-brand-600'
                  )}
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <span className="text-xs text-slate-400">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.message}</p>
              </div>
              {!item.isRead && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleMarkRead(item.id)}
                >
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
