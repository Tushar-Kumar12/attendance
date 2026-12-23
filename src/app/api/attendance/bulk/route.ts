import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import { bulkAttendanceSchema } from "@/lib/validation";
import { ClassModel } from "@/models/Class";
import { StudentModel } from "@/models/Student";
import { AttendanceModel } from "@/models/Attendance";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = bulkAttendanceSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid attendance payload." },
        { status: 400 }
      );
    }

    const { classId, date, records } = parsed.data;

    await connectDB();

    const classDoc = await ClassModel.findById(classId).lean();
    if (!classDoc) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    // Deduplicate incoming records by studentId (last write in payload wins)
    const deduped = new Map<string, "present" | "absent">();
    for (const r of records) {
      deduped.set(r.studentId, r.status);
    }

    const studentIds = Array.from(deduped.keys());
    const validStudents = await StudentModel.find(
      { _id: { $in: studentIds }, classId: classDoc._id },
      { _id: 1 }
    ).lean();

    if (validStudents.length === 0) {
      return NextResponse.json(
        { error: "No matching students found in this class." },
        { status: 404 }
      );
    }

    const validIds = validStudents.map((s) => String(s._id));

    await AttendanceModel.bulkWrite(
      validIds.map((studentId) => ({
        updateOne: {
          filter: { studentId, date },
          update: {
            $set: {
              classId: classDoc._id,
              status: deduped.get(studentId)!,
            },
            $setOnInsert: {
              studentId,
              date,
            },
          },
          upsert: true,
        },
      })),
      { ordered: false }
    );

    const savedRecords = await AttendanceModel.find(
      { studentId: { $in: validIds }, date },
      { _id: 1, studentId: 1, status: 1, date: 1 }
    ).lean();

    return NextResponse.json({
      date,
      updatedCount: savedRecords.length,
      records: savedRecords.map((rec) => ({
        id: String(rec._id),
        studentId: String(rec.studentId),
        status: rec.status,
        date: rec.date,
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to save attendance.");
  }
}
