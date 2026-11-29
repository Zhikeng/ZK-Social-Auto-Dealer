import { Router } from "express";
import { z } from "zod";
import { Car, Comment, Customer, Post } from "../models";
import { HttpError, parse, requireAuth, wrap } from "../middleware/auth";
import { emitToFollowers } from "../events";
import { publicUser, serializePost } from "../serializers";

const r = Router();
const AUTHOR_FIELDS = "firstName lastName username avatarColor bio";

r.get("/", requireAuth, wrap(async (req, res) => {
  const q = parse(z.object({
    scope: z.enum(["following", "all"]).default("following"),
    before: z.string().optional(), limit: z.coerce.number().min(1).max(50).default(20),
    author: z.string().optional(),
  }), req.query);

  const filter: any = {};
  if (q.author) filter.authorId = q.author;
  else if (q.scope === "following") {
    const me: any = await Customer.findById(req.userId).select("following").lean();
    filter.authorId = { $in: [req.userId, ...(me?.following ?? [])] };
  }
  if (q.before) filter.createdAt = { $lt: new Date(q.before) };

  const posts = await Post.find(filter).sort({ createdAt: -1 }).limit(q.limit ?? 20).populate("authorId", AUTHOR_FIELDS).lean();
  res.json({ posts: posts.map((p) => serializePost(p, req.userId)) });
}));

r.post("/", requireAuth, wrap(async (req, res) => {
  const b = parse(z.object({
    kind: z.enum(["experience", "checkin", "recommendation"]).default("experience"),
    text: z.string().max(1000).default(""),
    imageUrl: z.string().url().max(500).optional().or(z.literal("")),
    carId: z.string().optional(),
    checkIn: z.object({ place: z.string().max(120), lat: z.number().optional(), lon: z.number().optional() }).optional(),
  }).refine((v) => v.text.trim() || v.imageUrl || v.checkIn?.place, "Write something, add a photo link, or check in somewhere."), req.body);

  let carLabel: string | undefined, carVin: string | undefined;
  if (b.carId) {
    const car: any = await Car.findById(b.carId).lean();
    if (car) { carLabel = `${car.year} ${car.make} ${car.model}`; carVin = car.vin; }
  }
  const p = await Post.create({ authorId: req.userId, kind: b.kind, text: b.text, imageUrl: b.imageUrl || undefined, carId: carLabel ? b.carId : undefined, carLabel, carVin, checkIn: b.checkIn });
  const dto = serializePost(await p.populate("authorId", AUTHOR_FIELDS), req.userId);
  await emitToFollowers(req.userId!, "post", dto);
  res.status(201).json({ post: dto });
}));

r.post("/:id/like", requireAuth, wrap(async (req, res) => {
  const post: any = await Post.findById(req.params.id).select("likes");
  if (!post) throw new HttpError(404, "Post not found.");
  const liked = post.likes.some((l: any) => String(l) === req.userId);
  await Post.updateOne({ _id: post._id }, liked ? { $pull: { likes: req.userId } } : { $addToSet: { likes: req.userId } });
  res.json({ liked: !liked, likeCount: post.likes.length + (liked ? -1 : 1) });
}));

r.delete("/:id", requireAuth, wrap(async (req, res) => {
  const out = await Post.deleteOne({ _id: req.params.id, authorId: req.userId });
  if (!out.deletedCount) throw new HttpError(404, "Post not found or not yours.");
  await Comment.deleteMany({ postId: req.params.id });
  res.json({ ok: true });
}));

r.get("/:id/comments", requireAuth, wrap(async (req, res) => {
  const cs: any[] = await Comment.find({ postId: req.params.id }).sort({ createdAt: 1 }).populate("authorId", AUTHOR_FIELDS).lean();
  res.json({ comments: cs.map((c) => ({ id: String(c._id), text: c.text, createdAt: c.createdAt, author: publicUser(c.authorId) })) });
}));

r.post("/:id/comments", requireAuth, wrap(async (req, res) => {
  const b = parse(z.object({ text: z.string().min(1).max(500) }), req.body);
  if (!(await Post.exists({ _id: req.params.id }))) throw new HttpError(404, "Post not found.");
  const c = await Comment.create({ postId: req.params.id, authorId: req.userId, text: b.text });
  await Post.updateOne({ _id: req.params.id }, { $inc: { commentCount: 1 } });
  const pop: any = await c.populate("authorId", AUTHOR_FIELDS);
  res.status(201).json({ comment: { id: String(c._id), text: c.text, createdAt: (c as any).createdAt, author: publicUser(pop.authorId) } });
}));

export default r;
