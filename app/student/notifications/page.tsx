"use client";

import { NotificationList } from "@/components/notifications/notification-list";
import { Breadcrumbs, PageHeader } from "@/components/layout";
import { Card } from "@/components/ui";

export default function StudentNotificationsPage() {
  return (
    <div className="space-y-6">
      <Breadcrumbs
        items={[
          { label: "الطالب", href: "/student" },
          { label: "مركز الإشعارات" },
        ]}
      />
      <PageHeader
        title="الإشعارات والتنبيهات"
        description="تابع آخر التحديثات المتعلقة بدوراتك، مواعيد التقييمات، والتنبيهات الأكاديمية والتكيفية."
      />
      <Card className="p-4 sm:p-5">
        <NotificationList notifications={[]} isLoading={false} />
      </Card>
    </div>
  );
}
