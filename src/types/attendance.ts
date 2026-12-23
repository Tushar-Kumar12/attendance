export type AttendanceStatus = "present" | "absent";

export interface ClassItem {
  id: string;
  name: string;
  studentCount: number;
  presentToday: number;
  absentToday: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentItem {
  id: string;
  classId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceStudentRow {
  studentId: string;
  name: string;
  attendanceId: string | null;
  status: AttendanceStatus;
}

export interface AttendanceSheetResponse {
  classInfo: {
    id: string;
    name: string;
  };
  date: string;
  summary: {
    total: number;
    present: number;
    absent: number;
  };
  students: AttendanceStudentRow[];
}

export interface DashboardSummary {
  date: string;
  totalClasses: number;
  totalStudents: number;
  totalPresent: number;
  totalAbsent: number;
  classes: ClassItem[];
}
