import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import { classNameSchema, isValidObjectId, makeNameKey } from "@/lib/validation";
import { ClassModel } from "@/models/Class";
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
      return NextResponse.json({ error: "Invalid class ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = classNameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid class name." },
        { status: 400 }
      );
    }

    await connectDB();

    const name = parsed.data.name;
    const nameKey = makeNameKey(name);

    const duplicate = await ClassModel.findOne({
      nameKey,
      _id: { $ne: id },
    }).lean();

    if (duplicate) {
      return NextResponse.json(
        { error: `Class "${name}" already exists.` },
        { status: 409 }
      );
    }

    const updated = await ClassModel.findByIdAndUpdate(
      id,
      { name, nameKey },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    return NextResponse.json({
      classItem: {
        id: String(updated._id),
        name: updated.name,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to update class.");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidObjectId(id)) {
      return NextResponse.json({ error: "Invalid class ID." }, { status: 400 });
    }

    await connectDB();

    const existing = await ClassModel.findById(id).lean();
    if (!existing) {
      return NextResponse.json({ error: "Class not found." }, { status: 404 });
    }

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await AttendanceModel.deleteMany({ classId: existing._id }).session(session);
        await StudentModel.deleteMany({ classId: existing._id }).session(session);
        await ClassModel.deleteOne({ _id: existing._id }).session(session);
      });
    } catch {
      // Fallback for standalone MongoDB instances that don't support transactions
      await AttendanceModel.deleteMany({ classId: existing._id });
      await StudentModel.deleteMany({ classId: existing._id });
      await ClassModel.deleteOne({ _id: existing._id });
    } finally {
      await session.endSession();
    }

    return NextResponse.json({
      deleted: true,
      id: String(existing._id),
      name: existing.name,
    });
  } catch (error) {
    return handleApiError(error, "Failed to delete class.");
  }
}
