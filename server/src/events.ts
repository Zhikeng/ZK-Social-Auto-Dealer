import type { Response } from "express";
import { Customer } from "./models";

/**
 * Real-time layer using Server-Sent Events (SSE).
 * - "post" events go to the author and to everyone who follows the author.
 * - "sale"  events go to every connected client (powers the live dealership ticker).
 */
const clients = new Map<string, Set<Response>>();

export function addClient(userId: string, res: Response) {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(res);
  res.on("close", () => {
    clients.get(userId)?.delete(res);
    if (clients.get(userId)?.size === 0) clients.delete(userId);
  });
}

function send(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function emitToFollowers(authorId: string, event: string, data: unknown) {
  const followers = await Customer.find({ following: authorId }).select("_id").lean();
  const targets = new Set<string>([authorId, ...followers.map((f: any) => String(f._id))]);
  for (const id of targets) clients.get(id)?.forEach((res) => send(res, event, data));
}

export function emitToAll(event: string, data: unknown) {
  for (const set of clients.values()) set.forEach((res) => send(res, event, data));
}

export function startHeartbeat() {
  // keeps proxies (and Cloudflare) from closing idle streams
  setInterval(() => {
    for (const set of clients.values()) set.forEach((res) => res.write(": ping\n\n"));
  }, 25000);
}
