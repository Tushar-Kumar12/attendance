import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { handleApiError } from "@/lib/api-error";
import { fetchClassesWithStats } from "@/lib/queries";
import { getTodayIST, isValidDateString } from "@/lib/date";
import { classNameSchema, makeNameKey } from "@/lib/validation";
import { ClassModel } from "@/models/Class";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim().toLowerCase() ?? "";
    const dateParam = searchParams.get("date") ?? getTodayIST();
    const date = isValidDateString(dateParam) ? dateParam : getTodayIST();

    let classes = await fetchClassesWithStats(date);
    if (query) {
      classes = classes.filter((cls) => cls.name.toLowerCase().includes(query));
    }

    return NextResponse.json({ classes, date });
  } catch (error) {
    return handleApiError(error, "Failed to load classes.");
  }
}

export async function POST(request: NextRequest) {
  try {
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

    const existing = await ClassModel.findOne({ nameKey }).lean();
    if (existing) {
      return NextResponse.json(
        { error: `Class "${name}" already exists.` },
        { status: 409 }
      );
    }

    const created = await ClassModel.create({ name, nameKey });

    return NextResponse.json(
      {
        classItem: {
          id: String(created._id),
          name: created.name,
          studentCount: 0,
          presentToday: 0,
          absentToday: 0,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create class.");
  }
}
