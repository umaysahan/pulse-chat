import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  CreateRoomSchema,
  ListMessagesQuerySchema,
  OpenDmSchema,
  SearchMessagesSchema,
} from "../schemas/index.js";
import { messageService } from "../services/messageService.js";
import { roomService } from "../services/roomService.js";

export const roomsRouter = Router();

roomsRouter.use(requireAuth);

// GET /api/rooms — list channels + DMs for the authenticated user
roomsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const rooms = await roomService.listForUser(req.auth!.sub);
    res.json(rooms);
  })
);

// POST /api/rooms — create a channel
roomsRouter.post(
  "/",
  validate(CreateRoomSchema),
  asyncHandler(async (req, res) => {
    const room = await roomService.createChannel(req.body.name, req.auth!.sub);
    res.status(201).json(room);
  })
);

// POST /api/rooms/dm — open or create a DM with another user
roomsRouter.post(
  "/dm",
  validate(OpenDmSchema),
  asyncHandler(async (req, res) => {
    const room = await roomService.openDmWith(req.auth!.sub, req.body.username);
    res.status(201).json(room);
  })
);

// GET /api/rooms/:id — single room
roomsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const room = await roomService.getById(req.params.id, req.auth!.sub);
    res.json(room);
  })
);

// GET /api/rooms/:id/messages?limit=&before= — cursor-paginated history
roomsRouter.get(
  "/:id/messages",
  validate(ListMessagesQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const { limit, before } = req.query as any;
    const page = await messageService.listHistory(req.params.id, limit, before);
    res.json(page);
  })
);

// GET /api/rooms/:id/messages/search?q=&user=&limit= — search messages
roomsRouter.get(
  "/:id/messages/search",
  validate(SearchMessagesSchema, "query"),
  asyncHandler(async (req, res) => {
    const { q, user, limit } = req.query as any;
    const results = await messageService.search(req.params.id, q, user, limit);
    res.json(results);
  })
);

// POST /api/rooms/:id/read — mark room as read
roomsRouter.post(
  "/:id/read",
  asyncHandler(async (req, res) => {
    const at = await roomService.markRead(req.auth!.sub, req.params.id);
    res.json({ roomId: req.params.id, lastReadAt: at.toISOString() });
  })
);
