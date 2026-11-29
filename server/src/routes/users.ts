import { Router } from "express";
import { z } from "zod";
import { Car, Customer, Part, PartOrder, Post, Sale } from "../models";
import { HttpError, parse, requireAuth, wrap } from "../middleware/auth";
import { publicUser, serializePost } from "../serializers";
import { carDto } from "./cars";
import { partsDto } from "./parts";

const r = Router();
const AUTHOR_FIELDS = "firstName lastName username avatarColor bio";

/** Find people to follow */
r.get("/", requireAuth, wrap(async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  const me: any = await Customer.findById(req.userId).select("following").lean();
  const filter: any = { _id: { $ne: req.userId } };
  if (q) { const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); filter.$or = [{ firstName: rx }, { lastName: rx }, { username: rx }]; }
  const users = await Customer.find(filter).limit(30).lean();
  const following = new Set((me?.following ?? []).map(String));
  res.json({ users: users.map((u: any) => ({ ...publicUser(u), isFollowing: following.has(String(u._id)) })) });
}));

r.patch("/me", requireAuth, wrap(async (req, res) => {
  const b = parse(z.object({ bio: z.string().max(280) }), req.body);
  await Customer.updateOne({ _id: req.userId }, { bio: b.bio });
  res.json({ ok: true });
}));

/** Toggle a favorite car or part */
r.post("/me/favorites", requireAuth, wrap(async (req, res) => {
  const b = parse(z.object({ kind: z.enum(["car", "part"]), id: z.string() }), req.body);
  const field = b.kind === "car" ? "favoriteCars" : "favoriteParts";
  const me: any = await Customer.findById(req.userId).select(field).lean();
  const has = (me[field] ?? []).some((x: any) => String(x) === b.id);
  await Customer.updateOne({ _id: req.userId }, has ? { $pull: { [field]: b.id } } : { $addToSet: { [field]: b.id } });
  res.json({ saved: !has });
}));

r.post("/:id/follow", requireAuth, wrap(async (req, res) => {
  if (req.params.id === req.userId) throw new HttpError(400, "You can't follow yourself.");
  if (!(await Customer.exists({ _id: req.params.id }))) throw new HttpError(404, "User not found.");
  await Customer.updateOne({ _id: req.userId }, { $addToSet: { following: req.params.id } });
  res.json({ following: true });
}));

r.delete("/:id/follow", requireAuth, wrap(async (req, res) => {
  await Customer.updateOne({ _id: req.userId }, { $pull: { following: req.params.id } });
  res.json({ following: false });
}));

/** Profile: favorite cars, past purchases, experience posts */
r.get("/:id", requireAuth, wrap(async (req, res) => {
  const u: any = await Customer.findById(req.params.id).lean();
  if (!u) throw new HttpError(404, "User not found.");
  const [sales, partOrders, posts, followers, favCars, favParts, viewer] = await Promise.all([
    Sale.find({ customerId: u._id }).sort({ saleDate: -1 }).lean(),
    PartOrder.find({ customerId: u._id }).sort({ createdAt: -1 }).limit(10).lean(),
    Post.find({ authorId: u._id }).sort({ createdAt: -1 }).limit(30).populate("authorId", AUTHOR_FIELDS).lean(),
    Customer.countDocuments({ following: u._id }),
    Car.find({ _id: { $in: u.favoriteCars ?? [] } }).lean(),
    Part.find({ _id: { $in: u.favoriteParts ?? [] } }).lean(),
    Customer.findById(req.userId).select("following").lean() as any,
  ]);
  res.json({
    user: publicUser(u),
    city: u.address?.city, state: u.address?.state,
    followerCount: followers, followingCount: (u.following ?? []).length,
    isFollowing: (viewer?.following ?? []).some((f: any) => String(f) === String(u._id)),
    purchases: sales.map((s: any) => ({ id: String(s._id), carId: String(s.carId), saleDate: s.saleDate, salePrice: s.salePrice, ...s.snapshot })),
    partOrders: partOrders.map((o: any) => ({ id: String(o._id), total: o.total, createdAt: o.createdAt, items: o.items })),
    favoriteCars: favCars.map(carDto),
    favoriteParts: favParts.map(partsDto),
    posts: posts.map((p) => serializePost(p, req.userId)),
  });
}));

export default r;
