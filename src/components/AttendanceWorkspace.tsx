"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Copy,
  UserPlus,
  Users,
  Search,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  CloudCheck,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  XCircle,
  Zap,
} from "lucide-react";
import type {
  AttendanceSheetResponse,
  AttendanceStatus,
  AttendanceStudentRow,
} from "@/types/attendance";
import { formatDisplayDate } from "@/lib/date";
import { copyTextToClipboard, formatWhatsAppList } from "@/lib/whatsapp";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";

type SaveState = "idle" | "saving" | "saved" | "error";

interface AttendanceWorkspaceProps {
  initialSheet: AttendanceSheetResponse;
  allClasses: { id: string; name: string }[];
  todayIST: string;
}

export function AttendanceWorkspace({
  initialSheet,
  allClasses,
  todayIST,
}: AttendanceWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [classList, setClassList] = useState(allClasses);
  const [classInfo, setClassInfo] = useState(initialSheet.classInfo);
  const [editingClass, setEditingClass] = useState(false);
  const [editingClassName, setEditingClassName] = useState(
    initialSheet.classInfo.name
  );
  const [savingClassEdit, setSavingClassEdit] = useState(false);
  const [deleteClassOpen, setDeleteClassOpen] = useState(false);
  const [deletingClass, setDeletingClass] = useState(false);
  const [selectedDate, setSelectedDate] = useState(initialSheet.date);
  const [students, setStudents] = useState<AttendanceStudentRow[]>(
    initialSheet.students
  );
  const [loadingSheet, setLoadingSheet] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<SaveState>("idle");
  const pendingCountRef = useRef(0);
  const studentSeqRef = useRef<Map<string, number>>(new Map());
  const savedBadgeTimerRef = useRef<number | null>(null);

  const [search, setSearch] = useState("");
  const [showAddPanel, setShowAddPanel] = useState(
    initialSheet.students.length === 0
  );
  const [addMode, setAddMode] = useState<"single" | "bulk">("single");
  const [singleName, setSingleName] = useState("");
  const [bulkNames, setBulkNames] = useState("");
  const [addingStudent, setAddingStudent] = useState(false);

  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AttendanceStudentRow | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [showQuickMark, setShowQuickMark] = useState(false);
  const [quickMarkMode, setQuickMarkMode] = useState<AttendanceStatus>("absent");
  const [quickQuery, setQuickQuery] = useState("");
  const [quickSelectedIds, setQuickSelectedIds] = useState<string[]>([]);
  const [quickDropdownOpen, setQuickDropdownOpen] = useState(false);
  const [quickHighlightIdx, setQuickHighlightIdx] = useState(0);
  const quickInputRef = useRef<HTMLInputElement | null>(null);

  const sortedStudents = useMemo(() => {
    return [...students].sort((a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base" })
    );
  }, [students]);

  const quickSelectedStudents = useMemo(() => {
    const byId = new Map(students.map((s) => [s.studentId, s]));
    return quickSelectedIds
      .map((id) => byId.get(id))
      .filter((s): s is AttendanceStudentRow => Boolean(s));
  }, [students, quickSelectedIds]);

  const quickSuggestions = useMemo(() => {
    const selectedSet = new Set(quickSelectedIds);
    const q = quickQuery.trim().toLowerCase();
    return sortedStudents
      .filter((s) => !selectedSet.has(s.studentId))
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .slice(0, 12);
  }, [sortedStudents, quickSelectedIds, quickQuery]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedStudents;
    return sortedStudents.filter((s) => s.name.toLowerCase().includes(q));
  }, [sortedStudents, search]);

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const s of students) {
      if (s.status === "absent") absent += 1;
      else present += 1;
    }
    return { total: students.length, present, absent };
  }, [students]);

  const markSavedTransient = useCallback(() => {
    if (savedBadgeTimerRef.current) {
      window.clearTimeout(savedBadgeTimerRef.current);
    }
    setSaveState("saved");
    savedBadgeTimerRef.current = window.setTimeout(() => {
      setSaveState((prev) => (prev === "saved" ? "idle" : prev));
    }, 2500);
  }, []);

  const fetchSheetForDate = useCallback(
    async (targetClassId: string, targetDate: string) => {
      setLoadingSheet(true);
      setLoadError(null);
      try {
        const res = await fetch(
          `/api/attendance/${targetClassId}?date=${encodeURIComponent(targetDate)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setLoadError(data.error || "Failed to load attendance records.");
          showToast(data.error || "Failed to load attendance.", "error");
          return;
        }
        setClassInfo(data.classInfo);
        setSelectedDate(data.date);
        setStudents(data.students);
        setSaveState("idle");
        window.history.replaceState(
          null,
          "",
          `/attendance/${targetClassId}?date=${encodeURIComponent(targetDate)}`
        );
      } catch {
        setLoadError("Network error while loading attendance records.");
        showToast("Network error while loading attendance.", "error");
      } finally {
        setLoadingSheet(false);
      }
    },
    [showToast]
  );

  function handleClassChange(nextClassId: string) {
    if (!nextClassId || nextClassId === classInfo.id) return;
    router.push(`/attendance/${nextClassId}?date=${encodeURIComponent(selectedDate)}`);
  }

  function startEditClass() {
    setEditingClassName(classInfo.name);
    setEditingClass(true);
  }

  async function handleSaveClassEdit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = editingClassName.trim();
    if (!trimmed || savingClassEdit) return;

    setSavingClassEdit(true);
    try {
      const res = await fetch(`/api/classes/${classInfo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to rename class.", "error");
        return;
      }

      const updatedName = data.classItem.name as string;
      setClassInfo((prev) => ({ ...prev, name: updatedName }));
      setClassList((prev) =>
        prev.map((cls) =>
          cls.id === classInfo.id ? { ...cls, name: updatedName } : cls
        )
      );
      setEditingClass(false);
      showToast(`Class renamed to "${updatedName}".`, "success");
      router.refresh();
    } catch {
      showToast("Network error while renaming class.", "error");
    } finally {
      setSavingClassEdit(false);
    }
  }

  async function handleConfirmDeleteClass() {
    if (deletingClass) return;

    setDeletingClass(true);
    try {
      const res = await fetch(`/api/classes/${classInfo.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to delete class.", "error");
        return;
      }

      showToast(`Class "${classInfo.name}" deleted.`, "success");
      setDeleteClassOpen(false);
      router.push("/classes");
      router.refresh();
    } catch {
      showToast("Network error while deleting class.", "error");
    } finally {
      setDeletingClass(false);
    }
  }

  function handleDateChange(nextDate: string) {
    if (!nextDate || nextDate === selectedDate) return;
    void fetchSheetForDate(classInfo.id, nextDate);
  }

  async function handleToggleAttendance(row: AttendanceStudentRow) {
    const previousStatus = row.status;
    const nextStatus: AttendanceStatus =
      previousStatus === "present" ? "absent" : "present";
    const activeDate = selectedDate;
    const activeClassId = classInfo.id;

    // Monotonic sequence per student prevents rapid-click race conditions
    const nextSeq = (studentSeqRef.current.get(row.studentId) ?? 0) + 1;
    studentSeqRef.current.set(row.studentId, nextSeq);

    // 1. Optimistic UI update immediately
    setStudents((prev) =>
      prev.map((item) =>
        item.studentId === row.studentId
          ? { ...item, status: nextStatus }
          : item
      )
    );

    pendingCountRef.current += 1;
    setSaveState("saving");

    try {
      const res = await fetch("/api/attendance/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: activeClassId,
          date: activeDate,
          records: [{ studentId: row.studentId, status: nextStatus }],
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to save attendance.");
      }

      // Only apply server record ID if this is still the latest request for this student
      if (studentSeqRef.current.get(row.studentId) === nextSeq) {
        const saved = Array.isArray(data.records)
          ? data.records.find(
              (r: { studentId: string; id: string; status: AttendanceStatus }) =>
                r.studentId === row.studentId
            )
          : null;

        if (saved) {
          setStudents((prev) =>
            prev.map((item) =>
              item.studentId === row.studentId
                ? { ...item, attendanceId: saved.id, status: saved.status }
                : item
            )
          );
        }
      }

      pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
      if (pendingCountRef.current === 0) {
        markSavedTransient();
      }
    } catch (error) {
      pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);

      // Roll back ONLY if no newer toggle has been issued for this student
      if (studentSeqRef.current.get(row.studentId) === nextSeq) {
        setStudents((prev) =>
          prev.map((item) =>
            item.studentId === row.studentId
              ? { ...item, status: previousStatus }
              : item
          )
        );
      }

      setSaveState("error");
      showToast(
        error instanceof Error
          ? error.message
          : "Failed to save attendance. Reverted.",
        "error"
      );
    }
  }

  async function applyBatchAttendance(
    targetIds: string[],
    targetStatus: AttendanceStatus,
    successMessage: string
  ): Promise<boolean> {
    if (targetIds.length === 0 || bulkUpdating) return false;

    const activeDate = selectedDate;
    const activeClassId = classInfo.id;
    const targetSet = new Set(targetIds);

    // Snapshot previous statuses and bump per-student sequence numbers
    const prevStatusMap = new Map<string, AttendanceStatus>();
    const seqMap = new Map<string, number>();
    for (const s of students) {
      if (targetSet.has(s.studentId)) {
        prevStatusMap.set(s.studentId, s.status);
        const nextSeq = (studentSeqRef.current.get(s.studentId) ?? 0) + 1;
        studentSeqRef.current.set(s.studentId, nextSeq);
        seqMap.set(s.studentId, nextSeq);
      }
    }

    // Optimistic UI update
    setStudents((prev) =>
      prev.map((item) =>
        targetSet.has(item.studentId) ? { ...item, status: targetStatus } : item
      )
    );

    setBulkUpdating(true);
    pendingCountRef.current += 1;
    setSaveState("saving");

    try {
      const res = await fetch("/api/attendance/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: activeClassId,
          date: activeDate,
          records: targetIds.map((studentId) => ({
            studentId,
            status: targetStatus,
          })),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to save attendance.");
      }

      const savedList: Array<{
        studentId: string;
        id: string;
        status: AttendanceStatus;
      }> = Array.isArray(data.records) ? data.records : [];
      const savedByStudent = new Map(savedList.map((r) => [r.studentId, r]));

      setStudents((prev) =>
        prev.map((item) => {
          const expectedSeq = seqMap.get(item.studentId);
          if (
            expectedSeq === undefined ||
            studentSeqRef.current.get(item.studentId) !== expectedSeq
          ) {
            return item;
          }
          const saved = savedByStudent.get(item.studentId);
          if (!saved) return item;
          return { ...item, attendanceId: saved.id, status: saved.status };
        })
      );

      pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
      if (pendingCountRef.current === 0) {
        markSavedTransient();
      }
      showToast(successMessage, "success");
      return true;
    } catch (error) {
      pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);

      setStudents((prev) =>
        prev.map((item) => {
          const expectedSeq = seqMap.get(item.studentId);
          const prevStatus = prevStatusMap.get(item.studentId);
          if (
            expectedSeq !== undefined &&
            prevStatus !== undefined &&
            studentSeqRef.current.get(item.studentId) === expectedSeq
          ) {
            return { ...item, status: prevStatus };
          }
          return item;
        })
      );

      setSaveState("error");
      showToast(
        error instanceof Error
          ? error.message
          : "Failed to save attendance. Reverted.",
        "error"
      );
      return false;
    } finally {
      setBulkUpdating(false);
    }
  }

  async function handleMarkAll(targetStatus: AttendanceStatus) {
    if (students.length === 0) return;
    const label = targetStatus === "present" ? "Present" : "Absent";
    await applyBatchAttendance(
      students.map((s) => s.studentId),
      targetStatus,
      `All ${students.length} students marked ${label}.`
    );
  }

  function addQuickStudent(studentId: string) {
    setQuickSelectedIds((prev) =>
      prev.includes(studentId) ? prev : [...prev, studentId]
    );
    setQuickQuery("");
    setQuickHighlightIdx(0);
    setQuickDropdownOpen(true);
    quickInputRef.current?.focus();
  }

  function removeQuickStudent(studentId: string) {
    setQuickSelectedIds((prev) => prev.filter((id) => id !== studentId));
    quickInputRef.current?.focus();
  }

  async function handleApplyQuickMark() {
    if (quickSelectedIds.length === 0 || bulkUpdating) return;
    const count = quickSelectedIds.length;
    const label = quickMarkMode === "present" ? "Present" : "Absent";
    const ok = await applyBatchAttendance(
      quickSelectedIds,
      quickMarkMode,
      `${count} student${count > 1 ? "s" : ""} marked ${label}.`
    );
    if (ok) {
      setQuickSelectedIds([]);
      setQuickQuery("");
      setQuickDropdownOpen(false);
    }
  }

  function handleQuickKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setQuickDropdownOpen(true);
      setQuickHighlightIdx((prev) =>
        quickSuggestions.length === 0
          ? 0
          : (prev + 1) % quickSuggestions.length
      );
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setQuickDropdownOpen(true);
      setQuickHighlightIdx((prev) =>
        quickSuggestions.length === 0
          ? 0
          : (prev - 1 + quickSuggestions.length) % quickSuggestions.length
      );
      return;
    }

    if (e.key === "Backspace" && !quickQuery && quickSelectedIds.length > 0) {
      setQuickSelectedIds((prev) => prev.slice(0, -1));
      return;
    }

    if (e.key === "Escape") {
      setQuickDropdownOpen(false);
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      if (quickQuery.trim() && quickSuggestions.length > 0) {
        const picked =
          quickSuggestions[quickHighlightIdx] ?? quickSuggestions[0];
        if (picked) {
          addQuickStudent(picked.studentId);
        }
      } else if (quickSelectedIds.length > 0) {
        void handleApplyQuickMark();
      }
    }
  }

  async function handleCopyAbsent() {
    const absentNames = sortedStudents
      .filter((s) => s.status === "absent")
      .map((s) => s.name);

    if (absentNames.length === 0) {
      showToast("All students are present!", "info");
      return;
    }

    const message = formatWhatsAppList(
      classInfo.name,
      "Absent Students",
      absentNames
    );
    const copied = await copyTextToClipboard(message);
    if (copied) {
      showToast("Absent list copied successfully!", "success");
    } else {
      showToast("Unable to access clipboard.", "error");
    }
  }

  async function handleCopyPresent() {
    const presentNames = sortedStudents
      .filter((s) => s.status === "present")
      .map((s) => s.name);

    if (presentNames.length === 0) {
      showToast("No present students found!", "info");
      return;
    }

    const message = formatWhatsAppList(
      classInfo.name,
      "Present Students",
      presentNames
    );
    const copied = await copyTextToClipboard(message);
    if (copied) {
      showToast("Present list copied successfully!", "success");
    } else {
      showToast("Unable to access clipboard.", "error");
    }
  }

  async function handleAddSingleStudent(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = singleName.trim();
    if (!trimmed || addingStudent) return;

    setAddingStudent(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: classInfo.id,
          name: trimmed,
          date: selectedDate,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to add student.", "error");
        return;
      }

      setStudents((prev) => [
        ...prev,
        {
          studentId: data.student.id,
          name: data.student.name,
          attendanceId: null,
          status: "present",
        },
      ]);
      setSingleName("");
      showToast(`"${data.student.name}" added as Present.`, "success");
    } catch {
      showToast("Network error while adding student.", "error");
    } finally {
      setAddingStudent(false);
    }
  }

  async function handleAddBulkStudents(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkNames.trim() || addingStudent) return;

    setAddingStudent(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: classInfo.id,
          bulkNames,
          date: selectedDate,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to add students.", "error");
        return;
      }

      const added: Array<{ id: string; name: string }> = data.students ?? [];
      if (added.length > 0) {
        setStudents((prev) => [
          ...prev,
          ...added.map((s) => ({
            studentId: s.id,
            name: s.name,
            attendanceId: null,
            status: "present" as const,
          })),
        ]);
      }

      const skipped = Number(data.skippedCount ?? 0);
      if (added.length === 0) {
        showToast(
          data.message || "All entered students already exist.",
          "info"
        );
      } else {
        const suffix =
          skipped > 0 ? ` (${skipped} duplicate${skipped > 1 ? "s" : ""} skipped)` : "";
        showToast(
          `Added ${added.length} student${added.length > 1 ? "s" : ""}${suffix}.`,
          "success"
        );
        setBulkNames("");
      }
    } catch {
      showToast("Network error while adding students.", "error");
    } finally {
      setAddingStudent(false);
    }
  }

  function startEditStudent(row: AttendanceStudentRow) {
    setEditingStudentId(row.studentId);
    setEditingName(row.name);
  }

  function cancelEditStudent() {
    setEditingStudentId(null);
    setEditingName("");
  }

  async function handleSaveStudentEdit(studentId: string) {
    const trimmed = editingName.trim();
    if (!trimmed || savingEdit) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/students/${studentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to rename student.", "error");
        return;
      }

      setStudents((prev) =>
        prev.map((item) =>
          item.studentId === studentId
            ? { ...item, name: data.student.name }
            : item
        )
      );
      cancelEditStudent();
      showToast("Student name updated.", "success");
    } catch {
      showToast("Network error while updating student.", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDeleteStudent() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/students/${deleteTarget.studentId}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to delete student.", "error");
        return;
      }

      setStudents((prev) =>
        prev.filter((item) => item.studentId !== deleteTarget.studentId)
      );
      showToast(`"${deleteTarget.name}" removed.`, "success");
      setDeleteTarget(null);
    } catch {
      showToast("Network error while deleting student.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const isToday = selectedDate === todayIST;

  return (
    <div className="space-y-5">
      {/* Top Controls: Class Switcher + Class Edit/Delete + Date Picker + Today Button */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-[200px]">
            <label
              htmlFor="class-switcher"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              Class
            </label>
            {editingClass ? (
              <form
                onSubmit={handleSaveClassEdit}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={editingClassName}
                  onChange={(e) => setEditingClassName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setEditingClass(false);
                  }}
                  autoFocus
                  maxLength={80}
                  className="w-full min-w-[140px] rounded-xl border border-emerald-500 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingClassEdit || !editingClassName.trim()}
                  className="rounded-xl bg-emerald-600 p-2 text-white hover:bg-emerald-700 disabled:opacity-50"
                  title="Save class name"
                  aria-label="Save class name"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingClass(false)}
                  disabled={savingClassEdit}
                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
                  title="Cancel rename"
                  aria-label="Cancel rename"
                >
                  <X className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-1.5">
                <select
                  id="class-switcher"
                  value={classInfo.id}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white"
                >
                  {classList.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={startEditClass}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                  title={`Edit ${classInfo.name}`}
                  aria-label={`Edit ${classInfo.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteClassOpen(true)}
                  className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50"
                  title={`Delete ${classInfo.name}`}
                  aria-label={`Delete ${classInfo.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="attendance-date"
              className="mb-1 block text-xs font-medium text-slate-500"
            >
              Attendance Date (IST)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="attendance-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm font-medium text-slate-900 focus:border-emerald-500 focus:bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => handleDateChange(todayIST)}
                disabled={isToday || loadingSheet}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-default disabled:bg-emerald-50 disabled:text-emerald-700 disabled:border-emerald-200"
              >
                Today
              </button>
            </div>
          </div>
        </div>

        {/* Selected date & Save Status Indicator */}
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end lg:gap-1">
          <p className="text-xs font-medium text-slate-600">
            {formatDisplayDate(selectedDate)}
            {isToday ? " (Today)" : ""}
          </p>
          <div className="flex h-5 items-center gap-1.5 text-xs font-medium">
            {saveState === "saving" && (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Saving...
              </span>
            )}
            {saveState === "saved" && (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <CloudCheck className="h-3.5 w-3.5" />
                Saved
              </span>
            )}
            {saveState === "error" && (
              <span className="inline-flex items-center gap-1 text-rose-600">
                <AlertCircle className="h-3.5 w-3.5" />
                Save Failed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Live Statistics Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-slate-500">Total Students</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-emerald-700">Present</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-emerald-700 sm:text-3xl">
            {stats.present}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 shadow-xs sm:p-4">
          <p className="text-xs font-medium text-rose-700">Absent</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-rose-700 sm:text-3xl">
            {stats.absent}
          </p>
        </div>
      </div>

      {/* WhatsApp Copy Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={handleCopyAbsent}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-rose-700 active:scale-[0.99]"
        >
          <Copy className="h-4 w-4 shrink-0" />
          Copy Absent
        </button>
        <button
          type="button"
          onClick={handleCopyPresent}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 active:scale-[0.99]"
        >
          <Copy className="h-4 w-4 shrink-0" />
          Copy Present
        </button>
      </div>

      {/* Bulk Quick Actions: All Present / All Absent / Quick Mark by Name */}
      {students.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkUpdating || stats.present === stats.total}
              onClick={() => handleMarkAll("present")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              All Present
            </button>
            <button
              type="button"
              disabled={bulkUpdating || stats.absent === stats.total}
              onClick={() => handleMarkAll("absent")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" />
              All Absent
            </button>
            <button
              type="button"
              onClick={() => {
                setShowQuickMark((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => quickInputRef.current?.focus(), 0);
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showQuickMark
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Quick Mark (By Name)
            </button>
          </div>

          {showQuickMark && (
            <div className="mt-3.5 space-y-3 border-t border-slate-100 pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setQuickMarkMode("absent")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      quickMarkMode === "absent"
                        ? "bg-rose-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Mark Absent
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickMarkMode("present")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      quickMarkMode === "present"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Mark Present
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">
                  Click suggestion to add. Press Enter on empty input to apply.
                </p>
              </div>

              <div className="relative">
                <div className="flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 focus-within:border-emerald-500 focus-within:bg-white">
                  {quickSelectedStudents.map((s) => (
                    <span
                      key={s.studentId}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        quickMarkMode === "absent"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {s.name}
                      <button
                        type="button"
                        onClick={() => removeQuickStudent(s.studentId)}
                        className="rounded hover:bg-black/10"
                        aria-label={`Remove ${s.name}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    ref={quickInputRef}
                    type="text"
                    value={quickQuery}
                    onChange={(e) => {
                      setQuickQuery(e.target.value);
                      setQuickHighlightIdx(0);
                      setQuickDropdownOpen(true);
                    }}
                    onFocus={() => setQuickDropdownOpen(true)}
                    onBlur={() => {
                      window.setTimeout(() => setQuickDropdownOpen(false), 150);
                    }}
                    onKeyDown={handleQuickKeyDown}
                    placeholder={
                      quickSelectedStudents.length === 0
                        ? "Type student name to search..."
                        : "Add more names..."
                    }
                    className="min-w-[160px] flex-1 bg-transparent px-1 py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {quickDropdownOpen && quickSuggestions.length > 0 && (
                  <ul
                    role="listbox"
                    className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
                  >
                    {quickSuggestions.map((s, idx) => (
                      <li key={s.studentId}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            addQuickStudent(s.studentId);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                            idx === quickHighlightIdx
                              ? "bg-slate-100 font-semibold text-slate-900"
                              : "text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <span className="truncate">{s.name}</span>
                          <span
                            className={`ml-2 shrink-0 text-[11px] font-semibold ${
                              s.status === "present"
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {s.status === "present" ? "Present" : "Absent"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {quickDropdownOpen &&
                  quickQuery.trim() &&
                  quickSuggestions.length === 0 && (
                    <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-500 shadow-lg">
                      No matching student found for &ldquo;{quickQuery}&rdquo;.
                    </div>
                  )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {quickSelectedStudents.length} selected
                </span>
                <div className="flex items-center gap-2">
                  {quickSelectedStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickSelectedIds([]);
                        setQuickQuery("");
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={
                      quickSelectedStudents.length === 0 || bulkUpdating
                    }
                    onClick={handleApplyQuickMark}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      quickMarkMode === "absent"
                        ? "bg-rose-600 hover:bg-rose-700"
                        : "bg-emerald-600 hover:bg-emerald-700"
                    }`}
                  >
                    {bulkUpdating
                      ? "Saving..."
                      : `Mark ${
                          quickSelectedStudents.length > 0
                            ? `${quickSelectedStudents.length} `
                            : ""
                        }${quickMarkMode === "absent" ? "Absent" : "Present"}`}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Add Students Panel (Individual + Bulk) */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <button
          type="button"
          onClick={() => setShowAddPanel((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left"
        >
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <UserPlus className="h-4 w-4 text-emerald-600" />
            Add Students to {classInfo.name}
          </span>
          {showAddPanel ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showAddPanel && (
          <div className="border-t border-slate-100 p-4">
            <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setAddMode("single")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  addMode === "single"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Add Individual
              </button>
              <button
                type="button"
                onClick={() => setAddMode("bulk")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  addMode === "bulk"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Bulk Add (Comma-Separated)
              </button>
            </div>

            {addMode === "single" ? (
              <form
                onSubmit={handleAddSingleStudent}
                className="flex flex-col gap-2.5 sm:flex-row"
              >
                <input
                  type="text"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                  placeholder="Enter student name"
                  maxLength={100}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={addingStudent || !singleName.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" />
                  {addingStudent ? "Adding..." : "Add Student"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAddBulkStudents} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={bulkNames}
                  onChange={(e) => setBulkNames(e.target.value)}
                  placeholder="Nihal, Mayank, Aarav, Ansh, Pihu, Kavya, Daksh"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
                />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500">
                    Separate names with commas. Extra spaces and duplicates are
                    cleaned automatically. New students default to Present.
                  </p>
                  <button
                    type="submit"
                    disabled={addingStudent || !bulkNames.trim()}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Users className="h-4 w-4" />
                    {addingStudent ? "Adding..." : "Add Students"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Student Attendance List */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Student Attendance ({students.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search students..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
            />
          </div>
        </div>

        {loadError && (
          <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {loadError}
          </div>
        )}

        {loadingSheet ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
            Loading attendance for {formatDisplayDate(selectedDate)}...
          </div>
        ) : students.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              No students in {classInfo.name}
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Add students individually or paste comma-separated names above.
            </p>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No students match &ldquo;{search}&rdquo;.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredStudents.map((row, idx) => {
              const isPresent = row.status === "present";
              const isEditing = editingStudentId === row.studentId;

              return (
                <li
                  key={row.studentId}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/80"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="w-6 shrink-0 text-xs font-medium text-slate-400 tabular-nums">
                      {idx + 1}.
                    </span>

                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editingName}
                          onChange={(e) => setEditingName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleSaveStudentEdit(row.studentId);
                            } else if (e.key === "Escape") {
                              cancelEditStudent();
                            }
                          }}
                          autoFocus
                          maxLength={100}
                          className="w-full max-w-xs rounded-lg border border-emerald-500 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveStudentEdit(row.studentId)}
                          disabled={savingEdit || !editingName.trim()}
                          className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700 disabled:opacity-50"
                          aria-label="Save student name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditStudent}
                          disabled={savingEdit}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                          aria-label="Cancel edit"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900 sm:text-[15px]">
                          {row.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditStudent(row)}
                            className="rounded-lg bg-slate-50 p-1.5 text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-900"
                            title={`Edit ${row.name}`}
                            aria-label={`Edit ${row.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(row)}
                            className="rounded-lg bg-rose-50/70 p-1.5 text-rose-500 transition-colors hover:bg-rose-100 hover:text-rose-700"
                            title={`Delete ${row.name}`}
                            aria-label={`Delete ${row.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attendance Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isPresent}
                    aria-label={`${row.name}: ${isPresent ? "Present" : "Absent"}. Toggle attendance.`}
                    onClick={() => handleToggleAttendance(row)}
                    className="flex shrink-0 items-center gap-2.5"
                  >
                    <span
                      className={`hidden text-xs font-semibold sm:inline ${
                        isPresent ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {isPresent ? "Present" : "Absent"}
                    </span>
                    <span
                      className={`relative inline-flex h-7 w-13 items-center rounded-full transition-colors ${
                        isPresent ? "bg-emerald-600" : "bg-rose-500"
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                          isPresent ? "translate-x-7" : "translate-x-1"
                        }`}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove ${deleteTarget?.name ?? "student"}?`}
        description="This will remove the student from this class and delete their attendance records. This action cannot be undone."
        confirmLabel="Delete Student"
        loading={deleting}
        onConfirm={handleConfirmDeleteStudent}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={deleteClassOpen}
        title={`Delete ${classInfo.name}?`}
        description="This will permanently delete this class along with all its students and attendance history. This action cannot be undone."
        confirmLabel="Delete Class"
        loading={deletingClass}
        onConfirm={handleConfirmDeleteClass}
        onCancel={() => setDeleteClassOpen(false)}
      />
    </div>
  );
}
