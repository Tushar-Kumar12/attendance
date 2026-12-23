import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { fetchAttendanceSheet, fetchClassesWithStats } from "@/lib/queries";
import { getTodayIST, isValidDateString } from "@/lib/date";
import { isValidObjectId } from "@/lib/validation";
import { AttendanceWorkspace } from "@/components/AttendanceWorkspace";
import { DbErrorBanner } from "@/components/DbErrorBanner";
import type { AttendanceSheetResponse } from "@/types/attendance";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function ClassAttendancePage({
  params,
  searchParams,
}: PageProps) {
  const { classId } = await params;
  const resolvedSearch = await searchParams;
  const todayIST = getTodayIST();
  const dateParam = resolvedSearch.date?.trim();
  const selectedDate =
    dateParam && isValidDateString(dateParam) ? dateParam : todayIST;

  if (!isValidObjectId(classId)) {
    notFound();
  }

  let sheet: AttendanceSheetResponse | null = null;
  let allClasses: { id: string; name: string }[] = [];
  let dbError: string | null = null;

  try {
    const [loadedSheet, loadedClasses] = await Promise.all([
      fetchAttendanceSheet(classId, selectedDate),
      fetchClassesWithStats(selectedDate),
    ]);
    sheet = loadedSheet;
    allClasses = loadedClasses.map((c) => ({ id: c.id, name: c.name }));
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : "Unable to connect to MongoDB.";
  }

  if (dbError) {
    return (
      <div className="space-y-5">
        <Link
          href="/attendance"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Attendance
        </Link>
        <DbErrorBanner message={dbError} />
      </div>
    );
  }

  if (!sheet) {
    notFound();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1">
        <Link
          href="/attendance"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Classes
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {sheet.classInfo.name}
        </h1>
      </div>

      <AttendanceWorkspace
        initialSheet={sheet}
        allClasses={allClasses}
        todayIST={todayIST}
      />
    </div>
  );
}
