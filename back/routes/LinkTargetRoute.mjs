import express from "express";
import { requireAuth } from "../middlewares/AuthMiddleware.mjs";
import { getLinkTargets } from "../controllers/LinkTargetController.mjs";

// Route imbriquée dans /games/:gameId — exportée pour montage dans GamesRoute
export const linkTargetRouter = express.Router({ mergeParams: true });

linkTargetRouter.get("/link-targets", requireAuth, getLinkTargets);
