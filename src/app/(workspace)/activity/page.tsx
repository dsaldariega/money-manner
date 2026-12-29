import { Metadata } from "next";
import { ActivityView } from "@/features/activity/activity-view";

export const metadata: Metadata = { title: "Activity Log" };

export default function ActivityPage() {
  return <ActivityView />;
}
