import mongoose, { Schema, type Document, type Model } from "mongoose";

export type AttendanceStatus = "present" | "absent";

export interface IAttendance extends Document {
  _id: mongoose.Types.ObjectId;
  classId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD in Asia/Kolkata (IST)
  status: AttendanceStatus;
  createdAt: Date;
  updatedAt: Date;
}

const AttendanceSchema = new Schema<IAttendance>(
  {
    classId: {
      type: Schema.Types.ObjectId,
      ref: "Class",
      required: [true, "Class ID is required"],
      index: true,
    },
    studentId: {
      type: Schema.Types.ObjectId,
      ref: "Student",
      required: [true, "Student ID is required"],
    },
    date: {
      type: String,
      required: [true, "Attendance date is required"],
      match: [/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"],
    },
    status: {
      type: String,
      enum: ["present", "absent"],
      required: true,
      default: "present",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

AttendanceSchema.index({ studentId: 1, date: 1 }, { unique: true });
AttendanceSchema.index({ classId: 1, date: 1 });

export const AttendanceModel: Model<IAttendance> =
  mongoose.models.Attendance ||
  mongoose.model<IAttendance>("Attendance", AttendanceSchema);
