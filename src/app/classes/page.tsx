import { fetchClassesWithStats } from "@/lib/queries";
import { getTodayIST } from "@/lib/date";
import { ClassesManager } from "@/components/ClassesManager";
import { DbErrorBanner } from "@/components/DbErrorBanner";
import type { ClassItem } from "@/types/attendance";

export const dynamic = "force-dynamic";

export default async function ClassesPage() {
  let classes: ClassItem[] = [];
  let dbError: string | null = null;

  try {
    classes = await fetchClassesWithStats(getTodayIST());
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
          Classes
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Create, rename, or remove classes. Each class keeps its own student
          list and attendance records.
        </p>
      </div>

      {dbError ? (
        <DbErrorBanner message={dbError} />
      ) : (
        <ClassesManager initialClasses={classes} />
      )}
    </div>
  );
}
