import mongoose, { Document, Schema, Types } from "mongoose";

export const ATTENDANCE_STATUSES = ["PRESENT", "HALF_DAY", "ABSENT", "LEAVE"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface IEmployeeAttendance extends Document {
  businessId: Types.ObjectId;
  memberId: Types.ObjectId;
  userId: Types.ObjectId;
  dateKey: string;
  status: AttendanceStatus;
  checkInTime?: string;
  checkOutTime?: string;
  notes?: string;
  markedByUserId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const employeeAttendanceSchema = new Schema<IEmployeeAttendance>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    memberId: { type: Schema.Types.ObjectId, ref: "BusinessMember", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    dateKey: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    status: { type: String, enum: ATTENDANCE_STATUSES, required: true, default: "PRESENT" },
    checkInTime: { type: String, trim: true, maxlength: 12 },
    checkOutTime: { type: String, trim: true, maxlength: 12 },
    notes: { type: String, trim: true, maxlength: 240 },
    markedByUserId: { type: Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

employeeAttendanceSchema.index({ businessId: 1, memberId: 1, dateKey: 1 }, { unique: true });
employeeAttendanceSchema.index({ businessId: 1, dateKey: 1 });

export const EmployeeAttendanceModel = mongoose.model<IEmployeeAttendance>(
  "EmployeeAttendance",
  employeeAttendanceSchema
);
