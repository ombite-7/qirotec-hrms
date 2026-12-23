import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  role: {
    type: String,
    enum: ["employee", "leader", "team_lead", "tech_lead", "admin", "manager", "hr"],
    required: true,
  },
  readStatus: {
    type: Boolean,
    default: false,
  },
  triggeredBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: false, // Optional for role-based notifications
  },
  relatedUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  documentTypes: {
    type: [String],
    default: undefined,
  },
  uploadEventKey: {
    type: String,
  },
});

notificationSchema.index({ uploadEventKey: 1 }, { unique: true, sparse: true });

const Notification = mongoose.model("Notification", notificationSchema);

export default Notification;