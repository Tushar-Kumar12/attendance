import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { getTodayIST } from "@/lib/date";
import { ClassModel } from "@/models/Class";
import { StudentModel } from "@/models/Student";
import { AttendanceModel } from "@/models/Attendance";
import type {
  AttendanceSheetResponse,
  ClassItem,
  DashboardSummary,
} from "@/types/attendance";

export async function fetchClassesWithStats(dateStr?: string): Promise<ClassItem[]> {
  await connectDB();
  const targetDate = dateStr || getTodayIST();

  const [classes, studentCounts, absentCounts] = await Promise.all([
    ClassModel.find().sort({ nameKey: 1 }).lean(),
    StudentModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $group: { _id: "$classId", count: { $sum: 1 } } },
    ]),
    AttendanceModel.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
      { $match: { date: targetDate, status: "absent" } },
      { $group: { _id: "$classId", count: { $sum: 1 } } },
    ]),
  ]);

  const studentCountMap = new Map<string, number>();
  for (const row of studentCounts) {
    studentCountMap.set(String(row._id), row.count);
  }

  const absentCountMap = new Map<string, number>();
  for (const row of absentCounts) {
    absentCountMap.set(String(row._id), row.count);
  }

  return classes.map((cls) => {
    const id = String(cls._id);
    const studentCount = studentCountMap.get(id) ?? 0;
    const rawAbsent = absentCountMap.get(id) ?? 0;
    const absentToday = Math.min(rawAbsent, studentCount);
    const presentToday = Math.max(0, studentCount - absentToday);

    return {
      id,
      name: cls.name,
      studentCount,
      presentToday,
      absentToday,
      createdAt: cls.createdAt.toISOString(),
      updatedAt: cls.updatedAt.toISOString(),
    };
  });
}

export async function fetchDashboardSummary(dateStr?: string): Promise<DashboardSummary> {
  const targetDate = dateStr || getTodayIST();
  const classes = await fetchClassesWithStats(targetDate);

  let totalStudents = 0;
  let totalPresent = 0;
  let totalAbsent = 0;

  for (const cls of classes) {
    totalStudents += cls.studentCount;
    totalPresent += cls.presentToday;
    totalAbsent += cls.absentToday;
  }

  return {
    date: targetDate,
    totalClasses: classes.length,
    totalStudents,
    totalPresent,
    totalAbsent,
    classes,
  };
}

export async function fetchAttendanceSheet(
  classId: string,
  dateStr: string
): Promise<AttendanceSheetResponse | null> {
  await connectDB();

  const classDoc = await ClassModel.findById(classId).lean();
  if (!classDoc) return null;

  const [students, attendanceRecords] = await Promise.all([
    StudentModel.find({ classId: classDoc._id })
      .collation({ locale: "en", strength: 2 })
      .sort({ name: 1 })
      .lean(),
    AttendanceModel.find({ classId: classDoc._id, date: dateStr }).lean(),
  ]);

  const recordByStudent = new Map<
    string,
    { id: string; status: "present" | "absent" }
  >();
  for (const rec of attendanceRecords) {
    recordByStudent.set(String(rec.studentId), {
      id: String(rec._id),
      status: rec.status,
    });
  }

  let present = 0;
  let absent = 0;

  const rows = students.map((student) => {
    const studentId = String(student._id);
    const existing = recordByStudent.get(studentId);
    const status = existing?.status ?? "present";
    if (status === "absent") absent += 1;
    else present += 1;

    return {
      studentId,
      name: student.name,
      attendanceId: existing?.id ?? null,
      status,
    };
  });

  return {
    classInfo: {
      id: String(classDoc._id),
      name: classDoc.name,
    },
    date: dateStr,
    summary: {
      total: rows.length,
      present,
      absent,
    },
    students: rows,
  };
}
