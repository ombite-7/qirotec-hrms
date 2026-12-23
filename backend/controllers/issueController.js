import Issue from "../models/Issue.js";
import User from "../models/User.js";
import Team from "../models/Team.js";
import { createNotification } from "./notificationController.js";

const normalize = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const isTechLead = (user) =>
  normalize(user?.role) === "tech_lead" ||
  normalize(user?.position) === "tech_lead" ||
  normalize(user?.position) === "technical_lead";

const isAdmin = (user) => normalize(user?.role) === "admin";

// GET /api/issues/recipients — list all active team members, Team Leads & Tech Leads
export const getIssueRecipients = async (req, res) => {
  try {
    const users = await User.find({
      isActive: { $ne: false },
      _id: { $ne: req.user._id },
      role: { $in: ["employee", "tech_lead", "team_lead", "leader"] },
    })
      .select("name email role position")
      .sort({ name: 1 });

    res.status(200).json(users);
  } catch (err) {
    console.error("Failed to fetch issue recipients:", err);
    res.status(500).json({ message: "Failed to load recipients list" });
  }
};

const isTeamLead = (user) =>
  ["leader", "team_lead"].includes(normalize(user?.role)) ||
  normalize(user?.position) === "team_lead";

const getTeamMemberIds = async (leaderId) => {
  const teams = await Team.find({ leader: leaderId }).select("members");
  const ids = new Set([String(leaderId)]);
  teams.forEach((team) => {
    (team.members || []).forEach((m) => {
      if (m) ids.add(String(m));
    });
  });
  return Array.from(ids);
};

// GET /api/issues — list issues visible to the logged-in user
export const getIssues = async (req, res) => {
  try {
    const userId = req.user._id;
    let query = {};

    if (isAdmin(req.user) || isTechLead(req.user)) {
      query = {};
    } else if (isTeamLead(req.user)) {
      const memberIds = await getTeamMemberIds(userId);
      query = { $or: [{ assignedTo: { $in: memberIds } }, { raisedBy: { $in: memberIds } }] };
    } else {
      query = { $or: [{ assignedTo: userId }, { raisedBy: userId }] };
    }

    if (req.query.status && ["Open", "In Progress", "Resolved"].includes(req.query.status)) {
      query.status = req.query.status;
    }

    const issues = await Issue.find(query)
      .populate("raisedBy", "name email position role")
      .populate("assignedTo", "name email position role")
      .populate("project", "name")
      .populate("comments.author", "name role position")
      .sort({ createdAt: -1 });

    res.status(200).json(issues);
  } catch (err) {
    console.error("Failed to fetch issues:", err);
    res.status(500).json({ message: "Failed to load issues" });
  }
};

// POST /api/issues — raise a new issue
export const createIssue = async (req, res) => {
  try {
    const { title, description, priority, category, assignedTo, project } = req.body;

    if (!title?.trim() || !description?.trim() || !assignedTo) {
      return res.status(400).json({
        message: "Title, description, and recipient (Tech Lead / Team Lead) are required.",
      });
    }

    const issue = await Issue.create({
      title: title.trim(),
      description: description.trim(),
      priority: ["Low", "Medium", "High"].includes(priority) ? priority : "Medium",
      category: ["Bug / Error", "Blocker", "Access Issue", "Need Help", "Other"].includes(category)
        ? category
        : "Bug / Error",
      assignedTo,
      raisedBy: req.user._id,
      project: project || undefined,
      attachments: Array.isArray(req.taskAttachments) ? req.taskAttachments : [],
    });

    const populated = await Issue.findById(issue._id)
      .populate("raisedBy", "name email position role")
      .populate("assignedTo", "name email position role")
      .populate("project", "name")
      .populate("comments.author", "name role position");

    // Send real-time + desktop notification to the assignee
    await createNotification({
      message: `New issue raised by ${req.user.name}: ${populated.title}`,
      role: populated.assignedTo?.role || "employee",
      recipient: assignedTo,
      triggeredBy: req.user._id,
    }).catch((e) => console.error("Issue notification error:", e));

    res.status(201).json(populated);
  } catch (err) {
    console.error("Failed to create issue:", err);
    res.status(500).json({ message: "Failed to raise issue" });
  }
};

// PATCH /api/issues/:id — update status or add a comment
export const updateIssue = async (req, res) => {
  try {
    const { status, comment } = req.body;
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    const userId = String(req.user._id);
    let canManage =
      isAdmin(req.user) ||
      isTechLead(req.user) ||
      String(issue.assignedTo) === userId ||
      String(issue.raisedBy) === userId;

    if (!canManage && isTeamLead(req.user)) {
      const memberIds = await getTeamMemberIds(req.user._id);
      canManage =
        memberIds.includes(String(issue.assignedTo)) ||
        memberIds.includes(String(issue.raisedBy));
    }

    if (!canManage) {
      return res.status(403).json({ message: "Not authorized to update this issue" });
    }

    if (status && ["Open", "In Progress", "Resolved"].includes(status)) {
      issue.status = status;
    }

    if (comment && String(comment).trim()) {
      issue.comments.push({
        author: req.user._id,
        message: String(comment).trim(),
      });
    }

    await issue.save();

    const populated = await Issue.findById(issue._id)
      .populate("raisedBy", "name email position role")
      .populate("assignedTo", "name email position role")
      .populate("project", "name")
      .populate("comments.author", "name role position");

    // Notify the other party (raiser or assignee) of status/comment updates
    const targetUser = String(issue.raisedBy) === userId ? populated.assignedTo : populated.raisedBy;
    if (targetUser?._id && String(targetUser._id) !== userId) {
      const actionText = comment && String(comment).trim()
        ? `replied on issue "${populated.title}"`
        : `updated issue "${populated.title}" status to ${populated.status}`;
      await createNotification({
        message: `${req.user.name} ${actionText}`,
        role: targetUser.role || "employee",
        recipient: targetUser._id,
        triggeredBy: req.user._id,
      }).catch((e) => console.error("Issue update notification error:", e));
    }

    res.status(200).json(populated);
  } catch (err) {
    console.error("Failed to update issue:", err);
    res.status(500).json({ message: "Failed to update issue" });
  }
};

// DELETE /api/issues/:id — only Admin, Tech Lead, or Team Lead can delete issues
export const deleteIssue = async (req, res) => {
  try {
    if (!isAdmin(req.user) && !isTechLead(req.user) && !isTeamLead(req.user)) {
      return res.status(403).json({ message: "Only Admin, Tech Lead, or Team Lead can delete issues." });
    }

    const issue = await Issue.findByIdAndDelete(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    res.status(200).json({ message: "Issue deleted successfully", id: req.params.id });
  } catch (err) {
    console.error("Failed to delete issue:", err);
    res.status(500).json({ message: "Failed to delete issue" });
  }
};
