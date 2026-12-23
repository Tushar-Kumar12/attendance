"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Users,
  ArrowRight,
  Check,
  X,
  GraduationCap,
} from "lucide-react";
import type { ClassItem } from "@/types/attendance";
import { useToast } from "@/components/ToastProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface ClassesManagerProps {
  initialClasses: ClassItem[];
}

export function ClassesManager({ initialClasses }: ClassesManagerProps) {
  const { showToast } = useToast();
  const [classes, setClasses] = useState<ClassItem[]>(initialClasses);
  const [search, setSearch] = useState("");
  const [newClassName, setNewClassName] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClassItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...classes].sort((a, b) =>
      a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true })
    );
    if (!q) return sorted;
    return sorted.filter((cls) => cls.name.toLowerCase().includes(q));
  }, [classes, search]);

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newClassName.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to create class.", "error");
        return;
      }

      setClasses((prev) => [...prev, data.classItem]);
      setNewClassName("");
      showToast(`Class "${data.classItem.name}" created.`, "success");
    } catch {
      showToast("Network error while creating class.", "error");
    } finally {
      setCreating(false);
    }
  }

  function startEdit(cls: ClassItem) {
    setEditingId(cls.id);
    setEditingName(cls.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingName("");
  }

  async function handleSaveEdit(id: string) {
    const trimmed = editingName.trim();
    if (!trimmed || savingEdit) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/classes/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to rename class.", "error");
        return;
      }

      setClasses((prev) =>
        prev.map((cls) =>
          cls.id === id
            ? {
                ...cls,
                name: data.classItem.name,
                updatedAt: data.classItem.updatedAt,
              }
            : cls
        )
      );
      cancelEdit();
      showToast("Class renamed successfully.", "success");
    } catch {
      showToast("Network error while renaming class.", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/classes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error || "Failed to delete class.", "error");
        return;
      }

      setClasses((prev) => prev.filter((cls) => cls.id !== deleteTarget.id));
      showToast(`Class "${deleteTarget.name}" deleted.`, "success");
      setDeleteTarget(null);
    } catch {
      showToast("Network error while deleting class.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Class Card */}
      <form
        onSubmit={handleCreateClass}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
      >
        <label
          htmlFor="new-class-name"
          className="block text-sm font-semibold text-slate-900"
        >
          Create New Class
        </label>
        <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
          <input
            id="new-class-name"
            type="text"
            value={newClassName}
            onChange={(e) => setNewClassName(e.target.value)}
            placeholder="e.g. Class 7A, Class 10B"
            maxLength={80}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={creating || !newClassName.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {creating ? "Creating..." : "Create Class"}
          </button>
        </div>
      </form>

      {/* Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-slate-700">
          All Classes ({classes.length})
        </h2>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search classes..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Class Cards Grid */}
      {classes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <GraduationCap className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No classes yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Create your first class above to start adding students and marking
            daily attendance.
          </p>
        </div>
      ) : filteredClasses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No classes match &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredClasses.map((cls) => {
            const isEditing = editingId === cls.id;
            return (
              <div
                key={cls.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-slate-300"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveEdit(cls.id);
                        } else if (e.key === "Escape") {
                          cancelEdit();
                        }
                      }}
                      autoFocus
                      maxLength={80}
                      className="w-full rounded-lg border border-emerald-500 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        disabled={savingEdit}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(cls.id)}
                        disabled={savingEdit || !editingName.trim()}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingEdit ? "Saving..." : "Save"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-slate-900">
                          {cls.name}
                        </h3>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                          <Users className="h-3.5 w-3.5" />
                          {cls.studentCount}{" "}
                          {cls.studentCount === 1 ? "student" : "students"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(cls)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title={`Rename ${cls.name}`}
                          aria-label={`Rename ${cls.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cls)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title={`Delete ${cls.name}`}
                          aria-label={`Delete ${cls.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-3 text-xs font-medium">
                        <span className="text-emerald-700">
                          P: {cls.presentToday}
                        </span>
                        <span className="text-rose-600">
                          A: {cls.absentToday}
                        </span>
                      </div>
                      <Link
                        href={`/attendance/${cls.id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-600"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.name ?? "class"}?`}
        description="This will permanently delete this class along with all its students and attendance history. This action cannot be undone."
        confirmLabel="Delete Class"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
