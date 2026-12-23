import mongoose from "mongoose";
import { z } from "zod";
import { isValidDateString } from "@/lib/date";

export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function makeNameKey(value: string): string {
  return normalizeName(value).toLowerCase();
}

export function isValidObjectId(id: string): boolean {
  return typeof id === "string" && mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
}

/**
 * Splits a comma-separated string of student names, trims spaces, ignores
 * empties, and deduplicates case-insensitively while preserving first casing.
 */
export function parseBulkStudentNames(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of raw.split(",")) {
    const cleaned = normalizeName(part);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }

  return result;
}

export const classNameSchema = z.object({
  name: z
    .string()
    .transform(normalizeName)
    .refine((val) => val.length >= 1, "Class name is required")
    .refine((val) => val.length <= 80, "Class name must be 80 characters or fewer"),
});

export const createStudentSchema = z.object({
  classId: z.string().refine(isValidObjectId, "Invalid class ID"),
  name: z
    .string()
    .transform(normalizeName)
    .refine((val) => val.length >= 1, "Student name is required")
    .refine((val) => val.length <= 100, "Student name must be 100 characters or fewer")
    .optional(),
  bulkNames: z.string().optional(),
  date: z
    .string()
    .refine(isValidDateString, "Date must be in YYYY-MM-DD format")
    .optional(),
});

export const updateStudentSchema = z.object({
  name: z
    .string()
    .transform(normalizeName)
    .refine((val) => val.length >= 1, "Student name is required")
    .refine((val) => val.length <= 100, "Student name must be 100 characters or fewer"),
});

export const attendanceStatusSchema = z.enum(["present", "absent"]);

export const bulkAttendanceSchema = z.object({
  classId: z.string().refine(isValidObjectId, "Invalid class ID"),
  date: z.string().refine(isValidDateString, "Date must be in YYYY-MM-DD format"),
  records: z
    .array(
      z.object({
        studentId: z.string().refine(isValidObjectId, "Invalid student ID"),
        status: attendanceStatusSchema,
      })
    )
    .min(1, "At least one attendance record is required")
    .max(500, "Too many records in one request"),
});

export const updateAttendanceSchema = z.object({
  status: attendanceStatusSchema,
});
