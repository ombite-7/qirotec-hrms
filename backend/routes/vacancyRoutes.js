import express from "express";
import { createVacancy, getVacancies, updateVacancy, deleteVacancy } from "../controllers/vacancyController.js";
import { denyAdminMutation, protect } from "../middleware/authMiddleware.js";
import { restrictTo } from "../middleware/roleMiddleware.js";

const router = express.Router();

router.use(protect); // Need to be logged in for all
router.get("/", restrictTo("admin", "manager", "leader", "team_lead", "tech_lead", "hr"), getVacancies);
router.post("/", restrictTo("admin", "manager", "leader", "team_lead", "tech_lead"), denyAdminMutation, createVacancy);
router.put("/:id", restrictTo("admin", "manager", "leader", "team_lead", "tech_lead"), denyAdminMutation, updateVacancy);
router.delete("/:id", restrictTo("admin", "manager", "leader", "team_lead", "tech_lead"), denyAdminMutation, deleteVacancy);

export default router;
