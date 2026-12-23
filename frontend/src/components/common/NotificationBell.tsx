import { useState } from "react";

import { useMarkAsRead, useMyNotifications } from "@/hooks/useNotifications";
import { formatDateTime } from "@/lib/utils";

export default function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const { data: notifications } = useMyNotifications();
  const markAsReadMutation = useMarkAsRead();

  const unreadCount = notifications?.filter((n) => !n.read_at).length ?? 0;

  function handleNotificationClick(notificationId: number, isRead: boolean, actionUrl: string | null) {
    if (!isRead) {
      markAsReadMutation.mutate(notificationId);
    }
    if (actionUrl) {
      window.location.href = actionUrl;
    }
  }

  return (
    <div className="notification-bell-container">
      <button className="notification-bell" onClick={() => setIsOpen(!isOpen)}>
        🔔
        {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-dropdown-header">
            <h4>নোটিফিকেশন</h4>
            <button className="link-button" onClick={() => setIsOpen(false)}>
              ✕
            </button>
          </div>

          {notifications?.length === 0 && (
            <p className="notification-empty">কোনো নোটিফিকেশন নেই।</p>
          )}

          <div className="notification-list">
            {notifications?.map((notification) => (
              <div
                key={notification.id}
                className={`notification-item ${!notification.read_at ? "notification-unread" : ""}`}
                onClick={() =>
                  handleNotificationClick(notification.id, !!notification.read_at, notification.action_url)
                }
              >
                <p className="notification-title">{notification.title}</p>
                {notification.body && <p className="notification-body">{notification.body}</p>}
                <span className="notification-time">{formatDateTime(notification.created_at)}</span>
                {!notification.read_at && <span className="unread-dot" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}