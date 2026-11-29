import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Customer } from "../models";
import { HttpError, parse, requireAuth, signToken, wrap } from "../middleware/auth";
import { publicUser } from "../serializers";

const r = Router();
const COLORS = ["#1F5FBF", "#C8501E", "#2E7D5B", "#7A3FA0", "#B8860B", "#0F766E", "#B83259"];

const registerSchema = z.object({
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  username: z.string().min(3).max(24).regex(/^[a-zA-Z0-9_.]+$/, "letters, numbers, _ and . only"),
  email: z.string().email(),
  password: z.string().min(8),
  city: z.string().optional(),
  state: z.string().length(2).optional(),
});

const me = async (id: string) => {
  const u: any = await Customer.findById(id).lean();
  return { ...publicUser(u), email: u.email, favoriteCars: (u.favoriteCars ?? []).map(String), favoriteParts: (u.favoriteParts ?? []).map(String), following: (u.following ?? []).map(String) };
};

r.post("/register", wrap(async (req, res) => {
  const b = parse(registerSchema, req.body);
  const exists = await Customer.findOne({ $or: [{ email: b.email.toLowerCase() }, { username: b.username.toLowerCase() }] });
  if (exists) throw new HttpError(409, "That email or username is already taken.");
  const u = await Customer.create({
    firstName: b.firstName, lastName: b.lastName, email: b.email, username: b.username,
    passwordHash: await bcrypt.hash(b.password, 10),
    avatarColor: COLORS[Math.floor(Math.random() * COLORS.length)],
    address: { city: b.city, state: b.state?.toUpperCase() },
  });
  res.status(201).json({ token: signToken(String(u._id)), user: await me(String(u._id)) });
}));

r.post("/login", wrap(async (req, res) => {
  const b = parse(z.object({ email: z.string(), password: z.string() }), req.body);
  const u: any = await Customer.findOne({ email: b.email.toLowerCase() }).select("+passwordHash");
  if (!u?.passwordHash || !(await bcrypt.compare(b.password, u.passwordHash)))
    throw new HttpError(401, "Email or password is incorrect.");
  res.json({ token: signToken(String(u._id)), user: await me(String(u._id)) });
}));

r.get("/me", requireAuth, wrap(async (req, res) => res.json(await me(req.userId!))));

export default r;
