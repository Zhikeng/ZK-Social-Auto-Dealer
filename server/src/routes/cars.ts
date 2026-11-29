import { Router } from "express";
import { z } from "zod";
import { Car, Customer, Post, Sale, SalesRep, Service } from "../models";
import { HttpError, parse, requireAuth, wrap } from "../middleware/auth";
import { emitToAll, emitToFollowers } from "../events";
import { pretty, serializePost } from "../serializers";

const r = Router();

r.get("/", wrap(async (req, res) => {
  const q = parse(z.object({
    q: z.string().optional(), make: z.string().optional(),
    condition: z.enum(["NEW", "USED"]).optional(), engine: z.enum(["GASOLINE", "ELECTRIC"]).optional(),
    status: z.string().optional(), maxPrice: z.coerce.number().optional(),
    sort: z.enum(["price_asc", "price_desc", "year_desc", "rating_desc"]).default("price_desc"),
  }), req.query);

  const filter: Record<string, any> = {};
  if (q.q) { const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"); filter.$or = [{ make: rx }, { model: rx }, { color: rx }]; }
  if (q.make) filter.make = q.make;
  if (q.condition) filter.condition = q.condition;
  if (q.engine) filter.engine = q.engine;
  if (q.status) filter.status = q.status;
  if (q.maxPrice) filter.price = { $lte: q.maxPrice };

  const sort: any = { price_asc: { price: 1 }, price_desc: { price: -1 }, year_desc: { year: -1 }, rating_desc: { ratingAvg: -1 } }[q.sort ?? "price_desc"];
  const cars = await Car.find(filter).sort(sort).lean();
  const makes = await Car.distinct("make");
  res.json({ cars: cars.map(carDto), makes: makes.sort() });
}));

r.get("/:id", wrap(async (req, res) => {
  const car: any = await Car.findById(req.params.id).lean();
  if (!car) throw new HttpError(404, "Car not found.");
  const services = await Service.find({ carId: car._id }).sort({ serviceDate: -1 }).lean();
  res.json({ car: carDto(car), services });
}));

/** Purchase a car. The status flip is a single atomic update so two buyers can never win the same car. */
r.post("/:id/purchase", requireAuth, wrap(async (req, res) => {
  const { shareToFeed, note } = parse(z.object({ shareToFeed: z.boolean().default(true), note: z.string().max(500).optional() }), req.body ?? {});

  const car: any = await Car.findOneAndUpdate({ _id: req.params.id, status: "AVAILABLE" }, { status: "SOLD" }, { new: true });
  if (!car) throw new HttpError(409, "Sorry, this car is no longer available.");

  try {
    const buyer: any = await Customer.findById(req.userId).lean();
    const reps = await SalesRep.find({ endDate: null }).lean();
    const rep: any = reps[Math.floor(Math.random() * reps.length)];
    const sale = await Sale.create({
      carId: car._id, customerId: buyer._id, repId: rep._id, saleDate: new Date(), salePrice: car.price,
      snapshot: {
        make: car.make, model: car.model, year: car.year, vin: car.vin,
        customerName: `${pretty(buyer.firstName)} ${pretty(buyer.lastName)}`, repName: `${pretty(rep.firstName)} ${pretty(rep.lastName)}`,
      },
    });

    const label = `${car.year} ${car.make} ${car.model}`;
    emitToAll("sale", { carLabel: label, buyerFirstName: pretty(buyer.firstName), at: sale.saleDate });

    let post = null;
    if (shareToFeed) {
      const p = await Post.create({
        authorId: buyer._id, kind: "purchase", carId: car._id, carLabel: label, carVin: car.vin,
        text: note || `Just picked up my new ${label}!`,
      });
      const populated = await p.populate("authorId", "firstName lastName username avatarColor bio");
      post = serializePost(populated, String(buyer._id));
      await emitToFollowers(String(buyer._id), "post", post);
    }
    res.status(201).json({ sale, post, car: carDto(car) });
  } catch (err) {
    await Car.updateOne({ _id: car._id }, { status: "AVAILABLE" }); // roll back
    throw err;
  }
}));

export const carDto = (c: any) => ({
  id: String(c._id), vin: c.vin, make: c.make, model: c.model, year: c.year, color: c.color,
  mileage: c.mileage, condition: c.condition, price: c.price, status: c.status, engine: c.engine,
  country: c.country, ratingAvg: c.ratingAvg, ratingCount: c.ratingCount,
});

export default r;
