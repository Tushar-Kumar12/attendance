import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import {
  isValidObjectId,
  makeNameKey,
  updateStudentSchema,
} from "@/lib/validation";
import { StudentModel } from "@/models/Student";
import { AttendanceModel } from "@/models/Attendance";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateStudentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid student name." },
        { status: 400 }
      );
    }

    await connectDB();

    const current = await StudentModel.findById(id).lean();
    if (!current) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const name = parsed.data.name;
    const nameKey = makeNameKey(name);

    const duplicate = await StudentModel.findOne({
      classId: current.classId,
      nameKey,
      _id: { $ne: current._id },
    }).lean();

    if (duplicate) {
      return NextResponse.json(
        { error: `Student "${name}" already exists in this class.` },
        { status: 409 }
      );
    }

    const updated = await StudentModel.findByIdAndUpdate(
      id,
      { name, nameKey },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    return NextResponse.json({
      student: {
        id: String(updated._id),
        classId: String(updated.classId),
        name: updated.name,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update student.");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid student ID." }, { status: 400 });
    }

    await connectDB();

    const existing = await StudentModel.findById(id).lean();
    if (!existing) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await AttendanceModel.deleteMany({ studentId: existing._id }).session(session);
        await StudentModel.deleteOne({ _id: existing._id }).session(session);
      });
    } catch {
      await AttendanceModel.deleteMany({ studentId: existing._id });
      await StudentModel.deleteOne({ _id: existing._id });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      deleted: true,
      id: String(existing._id),
      name: existing.name,
    });
  } catch (error) {
    return handleApiError(error, "Failed to delete student.");
  }
}
