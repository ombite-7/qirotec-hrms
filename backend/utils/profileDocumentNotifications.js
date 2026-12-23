import { createHash } from "node:crypto";
import { createNotification } from "../controllers/notificationController.js";

const DOCUMENT_LABELS = {
  passportPhoto: "Passport Size Photograph",
  tenthMarksheet: "10th Marksheet",
  twelthDiplomaMarksheet: "12th/Diploma Marksheet",
  graduationMarksheet: "Graduation Marksheet",
  bankPassbookPhoto: "Bank Passbook Photo",
  aadharFront: "Aadhar Card (Front)",
  aadharBack: "Aadhar Card (Back)",
  panCard: "Pan Card",
  cv: "Updated CV",
};

const ROLE_LABELS = {
  employee: "Employee",
  leader: "Team Lead",
  team_lead: "Team Lead",
  tech_lead: "Tech Lead",
  hr: "HR",
};

export const notifyProfileDocumentUpload = async (user, uploadedUrls) => {
  const documentTypes = Object.keys(uploadedUrls || {});
  if (documentTypes.length === 0) return;

  const uploadedAt = documentTypes
    .map((type) => user.documents?.[type]?.uploadedAt)
    .filter(Boolean)
    .reduce((latest, date) => (date > latest ? date : latest), null);
  const formattedDate = (uploadedAt || new Date()).toISOString().slice(0, 10);
  const documentNames = documentTypes
    .map((type) => DOCUMENT_LABELS[type] || type)
    .join(", ");
  const roleLabel = ROLE_LABELS[user.role] || user.role;
  const message = `New profile document uploaded and waiting for verification: ${user.name} (${roleLabel}) uploaded ${documentNames} on ${formattedDate}. Click to review the profile verification record.`;
  const uploadEvent = documentTypes
    .map((type) => [
      type,
      new Date(user.documents?.[type]?.uploadedAt || 0).getTime(),
      uploadedUrls[type],
    ])
    .sort(([firstType], [secondType]) => firstType.localeCompare(secondType));

  await Promise.all(["hr", "admin"].map((role) => createNotification({
    message,
    role,
    triggeredBy: user._id,
    relatedUser: user._id,
    documentTypes,
    uploadEventKey: createHash("sha256")
      .update(JSON.stringify([String(user._id), role, uploadEvent]))
      .digest("hex"),
  })));
};
