import Link from "next/link";
import {
  GraduationCap,
  Users,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Plus,
  CalendarDays,
} from "lucide-react";
import { fetchDashboardSummary } from "@/lib/queries";
import { formatDisplayDate, getTodayIST } from "@/lib/date";
import { DbErrorBanner } from "@/components/DbErrorBanner";
import type { DashboardSummary } from "@/types/attendance";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const todayIST = getTodayIST();
  let summary: DashboardSummary | null = null;
  let dbError: string | null = null;

  try {
    summary = await fetchDashboardSummary(todayIST);
  } catch (error) {
    dbError =
      error instanceof Error
        ? error.message
        : "Unable to connect to MongoDB.";
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm text-slate-500">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
            {formatDisplayDate(todayIST)} (IST)
          </p>
        </div>

        <Link
          href="/classes"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          Manage Classes
        </Link>
      </div>

      {dbError ? (
        <DbErrorBanner message={dbError} />
      ) : summary ? (
        <>
          {/* Overview Stats */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Total Classes
                </p>
                <GraduationCap className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {summary.totalClasses}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Total Students
                </p>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {summary.totalStudents}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-emerald-700">
                  Present Today
                </p>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-700">
                {summary.totalPresent}
              </p>
            </div>

            <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-rose-700">
                  Absent Today
                </p>
                <XCircle className="h-4 w-4 text-rose-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-rose-700">
                {summary.totalAbsent}
              </p>
            </div>
          </div>

          {/* Quick Class Access */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Quick Attendance
              </h2>
              {summary.classes.length > 0 && (
                <Link
                  href="/attendance"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  View all
                </Link>
              )}
            </div>

            {summary.classes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  No classes created yet
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Create your first class to add students and start marking
                  attendance in seconds.
                </p>
                <Link
                  href="/classes"
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  Create First Class
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {summary.classes.map((cls) => (
                  <Link
                    key={cls.id}
                    href={`/attendance/${cls.id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-emerald-300 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-slate-900 group-hover:text-emerald-700">
                          {cls.name}
                        </h3>
                        <p className="mt-1 text-xs font-medium text-slate-500">
                          {cls.studentCount}{" "}
                          {cls.studentCount === 1 ? "student" : "students"}
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs font-semibold">
                      <span className="rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">
                        Present: {cls.presentToday}
                      </span>
                      <span className="rounded-md bg-rose-50 px-2 py-1 text-rose-700">
                        Absent: {cls.absentToday}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
