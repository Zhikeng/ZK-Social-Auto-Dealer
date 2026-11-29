import { Router } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { Car, Part, Review } from "../models";
import { HttpError, parse, requireAuth, wrap } from "../middleware/auth";
import { publicUser } from "../serializers";

const r = Router();
const schema = z.object({ targetType: z.enum(["car", "part"]), targetId: z.string() });

r.get("/", wrap(async (req, res) => {
  const q = parse(schema, req.query);
  const reviews: any[] = await Review.find(q).sort({ createdAt: -1 }).limit(50).populate("authorId", "firstName lastName username avatarColor bio").lean();
  res.json({
    reviews: reviews.map((v) => ({ id: String(v._id), rating: v.rating, text: v.text, createdAt: v.createdAt, author: publicUser(v.authorId) })),
  });
}));

r.post("/", requireAuth, wrap(async (req, res) => {
  const b = parse(schema.extend({ rating: z.number().int().min(1).max(5), text: z.string().max(1000).default("") }), req.body);
  const Target: any = b.targetType === "car" ? Car : Part;
  if (!(await Target.exists({ _id: b.targetId }))) throw new HttpError(404, "Item not found.");

  await Review.findOneAndUpdate(
    { targetType: b.targetType, targetId: b.targetId, authorId: req.userId },
    { rating: b.rating, text: b.text }, { upsert: true, new: true, setDefaultsOnInsert: true });

  const [agg] = await Review.aggregate([
    { $match: { targetType: b.targetType, targetId: new Types.ObjectId(b.targetId) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, n: { $sum: 1 } } },
  ]);
  const ratingAvg = Math.round((agg?.avg ?? 0) * 10) / 10;
  await Target.updateOne({ _id: b.targetId }, { ratingAvg, ratingCount: agg?.n ?? 0 });
  res.status(201).json({ ratingAvg, ratingCount: agg?.n ?? 0 });
}));

export default r;
