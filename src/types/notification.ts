/** Schema hàng đợi / snapshot thông báo Admin (nhánh GitHub `data`). */

export type NotificationAudience = 'all' | 'free' | 'vip';

export type NotificationPriority = 'low' | 'normal' | 'urgent';

export type NotificationQueueStatus = 'draft' | 'scheduled' | 'sent';

export type UserPlan = 'free' | 'vip';

/** Một mục trong `notifications-queue.json` / `notifications-latest.json`. */
export interface ScheduledNotification {
  id: string;
  title: string;
  body: string;
  /** Tên Điện lực / khu vực. Mảng rỗng = gửi tất cả. */
  targetUnits: string[];
  audience: NotificationAudience;
  priority: NotificationPriority;
  /** ISO-8601, múi giờ +07:00. Ví dụ `2026-12-25T08:00:00+07:00`. */
  scheduledAt: string;
  deepLink: string;
  status: NotificationQueueStatus;
  sentAt?: string;
}

export interface NotificationQueueFile {
  updatedAt: string;
  items: ScheduledNotification[];
}

export interface NotificationSnapshotFile {
  ok?: boolean;
  source?: string;
  updatedAt: string;
  count?: number;
  items: ScheduledNotification[];
}
