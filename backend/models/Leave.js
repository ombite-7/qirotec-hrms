// models/Leave.js
import mongoose from "mongoose";

export const LEAVE_TYPES = ["Casual", "Sick", "Earned", "Other"];

const leaveSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  leaveType: { type: String, enum: LEAVE_TYPES, default: "Other" },
  reason: { type: String, required: true },
  fromDate: { type: Date, required: true },
  toDate: { type: Date, required: true },
  totalDays: { type: Number },
  halfDay: { type: Boolean, default: false },
  halfDayType: { type: String, enum: ["first_half", "second_half", null], default: null },
  status: { type: String, enum: ["Pending", "Approved", "Rejected", "Cancelled"], default: "Pending" },
  approvalRemarks: { type: String, trim: true, maxlength: 1000, default: "" },
  appliedAt: { type: Date, default: Date.now },
});

const Leave = mongoose.model("Leave", leaveSchema);

export default Leave;
