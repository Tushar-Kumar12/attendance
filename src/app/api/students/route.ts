import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import { getTodayIST } from "@/lib/date";
import {
  createStudentSchema,
  isValidObjectId,
  makeNameKey,
  parseBulkStudentNames,
} from "@/lib/validation";
import { ClassModel } from "@/models/Class";
import { StudentModel } from "@/models/Student";
import { AttendanceModel } from "@/models/Attendance";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const classId = searchParams.get("classId")?.trim() ?? "";
    const query = searchParams.get("q")?.trim().toLowerCase() ?? "";

    if (!isValidObjectId(classId)) {
      return NextResponse.json(
        { error: "A valid classId query parameter is required." },
        { status: 400 }
      );
    }

    await connectDB();

    const students = await StudentModel.find({ classId })
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .lean();

    const filtered = query
      ? students.filter((s) => s.name.toLowerCase().includes(query))
      : students;

    return NextResponse.json({
      students: filtered.map((s) => ({
        id: String(s._id),
        classId: String(s.classId),
        name: s.name,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load students.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json().catch(() => null);
    const parsed = createStudentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student input." },
        { status: 400 }
      );
    }

    const { classId, name, bulkNames, date } = parsed.data;
    const isBulk = typeof bulkNames === "string" && bulkNames.trim().length > 0;

    if (!isBulk && !name) {
      return NextResponse.json(
        { error: "Provide a student name or comma-separated names." },
        { status: 400 }
      );
    }

    await connectDB();

    const classDoc = await ClassModel.findById(classId).lean();
    if (!classDoc) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const targetDate = date ?? getTodayIST();

    // Single student add
    if (!isBulk && name) {
      const nameKey = makeNameKey(name);
      const duplicate = await StudentModel.findOne({ classId, nameKey }).lean();
      if (duplicate) {
        return NextResponse.json(
          { error: `Student "${name}" already exists in ${classDoc.name}.` },
          { status: 409 }
        );
      }

      const created = await StudentModel.create({
        classId: classDoc._id,
        name,
        nameKey,
      });

      await AttendanceModel.updateOne(
        { studentId: created._id, date: targetDate },
        {
          $setOnInsert: {
            classId: classDoc._id,
            studentId: created._id,
            date: targetDate,
            status: "present",
          },
        },
        { upsert: true }
      );

      return NextResponse.json(
        {
          addedCount: 1,
          skippedCount: 0,
          student: {
            id: String(created._id),
            classId: String(created.classId),
            name: created.name,
            createdAt: created.createdAt.toISOString(),
            updatedAt: created.updatedAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    // Bulk comma-separated student add
    const parsedNames = parseBulkStudentNames(bulkNames ?? "");
    if (parsedNames.length === 0) {
      return NextResponse.json(
        { error: "No valid student names found. Separate names with commas." },
        { status: 400 }
      );
    }

    const existingStudents = await StudentModel.find(
      { classId: classDoc._id },
      { nameKey: 1 }
    ).lean();
    const existingKeys = new Set(existingStudents.map((s) => s.nameKey));

    const toInsert = parsedNames.filter((n) => !existingKeys.has(makeNameKey(n)));
    const skippedDuplicates = parsedNames.length - toInsert.length;

    if (toInsert.length === 0) {
      return NextResponse.json(
        {
          addedCount: 0,
          skippedCount: skippedDuplicates,
          students: [],
          message: "All entered students already exist in this class.",
        },
        { status: 200 }
      );
    }

    const docs = toInsert.map((studentName) => ({
      classId: classDoc._id,
      name: studentName,
      nameKey: makeNameKey(studentName),
    }));

    const inserted = await StudentModel.insertMany(docs, { ordered: false });

    if (inserted.length > 0) {
      await AttendanceModel.bulkWrite(
        inserted.map((s) => ({
          updateOne: {
            filter: { studentId: s._id, date: targetDate },
            update: {
              $setOnInsert: {
                classId: classDoc._id,
                studentId: s._id,
                date: targetDate,
                status: "present",
              },
            },
            upsert: true,
          },
        })),
        { ordered: false }
      );
    }

    return NextResponse.json(
      {
        addedCount: inserted.length,
        skippedCount: skippedDuplicates,
        students: inserted.map((s) => ({
          id: String(s._id),
          classId: String(s.classId),
          name: s.name,
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
        })),
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to add students.");
  }
}
