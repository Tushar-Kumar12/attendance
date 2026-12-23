import { fetchClassesWithStats } from "@/lib/queries";
import { formatDisplayDate, getTodayIST } from "@/lib/date";
import { AttendanceLanding } from "@/components/AttendanceLanding";
import { DbErrorBanner } from "@/components/DbErrorBanner";
import type { ClassItem } from "@/types/attendance";

export const dynamic = "force-dynamic";

export default async function AttendancePage() {
  const todayIST = getTodayIST();
  let classes: ClassItem[] = [];
  let dbError: string | null = null;

  try {
    classes = await fetchClassesWithStats(todayIST);
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : "Unable to connect to MongoDB.";
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Attendance
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Select a class to mark attendance for {formatDisplayDate(todayIST)}{" "}
          (IST) and copy WhatsApp-ready lists.
        </p>
      </div>

      {dbError ? (
        <DbErrorBanner message={dbError} />
      ) : (
        <AttendanceLanding classes={classes} />
      )}
    </div>
  );
}
