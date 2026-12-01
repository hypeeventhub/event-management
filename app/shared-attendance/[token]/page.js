import { SharedAttendanceView } from "@/components/attendees/shared-attendance-view";

export const metadata = {
  title: "Shared attendance",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function SharedAttendancePage({ params }) {
  const { token } = await params;
  return <SharedAttendanceView token={token} />;
}
