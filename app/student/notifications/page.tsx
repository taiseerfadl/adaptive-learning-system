"use client";

import { PageHeader } from "@/components/layout";
import { NotificationList } from "@/components/notifications/notification-list";

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="الإشعارات"
        description="واجهة الإشعارات ضمن مساحة الطالب."
      />
      <NotificationList notifications={[]} isLoading={false} />
    </div>
  );
}
