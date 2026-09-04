import type { Request, Response, NextFunction } from "express";
import { listNotifications, getUnreadCount, markRead, markAllRead } from "../services/notifications.service.js";
import { notificationQuerySchema } from "../schemas/notification.schema.js";

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = notificationQuerySchema.parse(req.query);
    const [notifications, unreadCount] = await Promise.all([listNotifications(query), getUnreadCount()]);
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function readOne(req: Request, res: Response, next: NextFunction) {
  try {
    await markRead(Number(req.params.id));
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function readAll(_req: Request, res: Response, next: NextFunction) {
  try {
    await markAllRead();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
