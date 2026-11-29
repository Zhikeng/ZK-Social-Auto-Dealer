import { Router } from "express";
import { z } from "zod";
import { Customer, Part, PartOrder, Post } from "../models";
import { HttpError, parse, requireAuth, wrap } from "../middleware/auth";
import { emitToFollowers } from "../events";
import { serializePost } from "../serializers";

const r = Router();

const partDto = (p: any) => ({
  id: String(p._id), name: p.name, description: p.description, manufacturer: p.manufacturer,
  unitPrice: p.unitPrice, stockQuantity: p.stockQuantity, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount,
});

r.get("/", wrap(async (req, res) => {
  const q = parse(z.object({ q: z.string().optional(), sort: z.enum(["price_asc", "price_desc", "rating_desc", "name"]).default("name") }), req.query);
  const filter: any = {};
  if (q.q) { const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); filter.$or = [{ name: rx }, { description: rx }, { manufacturer: rx }]; }
  const sort: any = { price_asc: { unitPrice: 1 }, price_desc: { unitPrice: -1 }, rating_desc: { ratingAvg: -1 }, name: { name: 1, unitPrice: 1 } }[q.sort ?? "name"];
  res.json({ parts: (await Part.find(filter).sort(sort).lean()).map(partDto) });
}));

r.get("/:id", wrap(async (req, res) => {
  const p = await Part.findById(req.params.id).lean();
  if (!p) throw new HttpError(404, "Part not found.");
  res.json({ part: partDto(p) });
}));

/** Order parts. Stock is decremented atomically per line; if any line fails, earlier lines are restored. */
r.post("/order", requireAuth, wrap(async (req, res) => {
  const b = parse(z.object({
    items: z.array(z.object({ partId: z.string(), quantity: z.number().int().min(1).max(50) })).min(1),
    shareToFeed: z.boolean().default(false),
  }), req.body);

  const done: { partId: string; quantity: number; doc: any }[] = [];
  try {
    for (const it of b.items) {
      const doc: any = await Part.findOneAndUpdate(
        { _id: it.partId, stockQuantity: { $gte: it.quantity } },
        { $inc: { stockQuantity: -it.quantity } }, { new: true });
      if (!doc) throw new HttpError(409, "One of the parts is out of stock in the quantity you asked for.");
      done.push({ ...it, doc });
    }
  } catch (e) {
    await Promise.all(done.map((d) => Part.updateOne({ _id: d.partId }, { $inc: { stockQuantity: d.quantity } })));
    throw e;
  }

  const items = done.map((d) => ({ partId: d.doc._id, partName: d.doc.name, manufacturer: d.doc.manufacturer, unitPrice: d.doc.unitPrice, quantity: d.quantity }));
  const total = Math.round(items.reduce((s, i) => s + i.unitPrice * i.quantity, 0) * 100) / 100;
  const order = await PartOrder.create({ customerId: req.userId, items, total });

  let post = null;
  if (b.shareToFeed) {
    const names = items.map((i) => `${i.quantity}× ${i.partName.toLowerCase()} (${i.manufacturer})`).join(", ");
    const p = await Post.create({ authorId: req.userId, kind: "parts", text: `Picked up parts: ${names}.` });
    post = serializePost(await p.populate("authorId", "firstName lastName username avatarColor bio"), req.userId);
    await emitToFollowers(req.userId!, "post", post);
  }
  res.status(201).json({ order, post });
}));

export const partsDto = partDto;
export default r;
