import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import { getTodayIST, isValidDateString } from "@/lib/date";
import { fetchAttendanceSheet } from "@/lib/queries";
import { isValidObjectId, updateAttendanceSchema } from "@/lib/validation";
import { AttendanceModel } from "@/models/Attendance";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/attendance/[classId]?date=YYYY-MM-DD
 * Returns all students in the class with their attendance status for the given IST date.
 */
export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const { id: classId } = await context.params;
    if (!isValidObjectId(classId)) {
      return NextResponse.json({ error: "Invalid class ID." }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date")?.trim();
    const date = dateParam || getTodayIST();

    if (!isValidDateString(date)) {
      return NextResponse.json(
        { error: "Date must be in YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    const sheet = await fetchAttendanceSheet(classId, date);
    if (!sheet) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    return NextResponse.json(sheet);
  } catch (error) {
    return handleApiError(error, "Failed to load attendance sheet.");
  }
}

/**
 * PUT /api/attendance/[id]
 * Updates a single attendance record by its MongoDB _id.
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json(
        { error: "Invalid attendance record ID." },
        { status: 400 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateAttendanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status." },
        { status: 400 }
      );
    }

    await connectDB();

    const updated = await AttendanceModel.findByIdAndUpdate(
      id,
      { status: parsed.data.status },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Attendance record not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      record: {
        id: String(updated._id),
        classId: String(updated.classId),
        studentId: String(updated.studentId),
        date: updated.date,
        status: updated.status,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update attendance record.");
  }
}
