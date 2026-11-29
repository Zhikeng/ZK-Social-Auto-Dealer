/**
 * Loads the converted ZK Auto Dealer SQL data into MongoDB.
 *   npm run seed            -> wipes the app collections and reloads everything
 * Demo login for EVERY seeded customer:  <their email>  /  Password123!
 */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { config } from "../config";
import { Car, Comment, Customer, Part, PartOrder, Post, Review, Sale, SalesRep, Service } from "../models";
import { pretty } from "../serializers";

const load = (name: string): any[] => JSON.parse(fs.readFileSync(path.join(__dirname, "data", `${name}.json`), "utf8"));
const COLORS = ["#1F5FBF", "#C8501E", "#2E7D5B", "#7A3FA0", "#B8860B", "#0F766E", "#B83259"];
const DEMO_PASSWORD = "Password123!";

async function main() {
  await mongoose.connect(config.mongoUri);
  console.log("Connected. Clearing old data…");
  await Promise.all([Car, Comment, Customer, Part, PartOrder, Post, Review, Sale, SalesRep, Service].map((m: any) => m.deleteMany({})));

  /* ── customers ── */
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const rawCustomers = load("customers");
  const customers = await Customer.insertMany(rawCustomers.map((c, i) => ({
    legacyId: c.legacyId, firstName: pretty(c.firstName), lastName: pretty(c.lastName), email: c.email,
    phone: c.phone, region: c.region,
    address: { street: pretty(c.street), city: pretty(c.city), state: c.state, zip: c.zip },
    username: `${c.firstName}.${c.lastName}`.toLowerCase().replace(/[^a-z.]/g, ""),
    passwordHash: hash, avatarColor: COLORS[i % COLORS.length],
    bio: "ZK Auto customer.",
  })));
  const custByLegacy = new Map(customers.map((c: any) => [c.legacyId, c]));

  // SQL self-reference `referred` -> referredBy ObjectId, and referrals become the first "follows"
  for (const raw of rawCustomers) {
    if (!raw.referredLegacyId) continue;
    const me: any = custByLegacy.get(raw.legacyId), ref: any = custByLegacy.get(raw.referredLegacyId);
    await Customer.updateOne({ _id: me._id }, { referredBy: ref._id, $addToSet: { following: ref._id } });
    await Customer.updateOne({ _id: ref._id }, { $addToSet: { following: me._id } });
  }
  // a few extra follows so every demo feed has something in it
  for (let i = 0; i < customers.length; i++) {
    const next = [customers[(i + 1) % customers.length], customers[(i + 2) % customers.length]].map((c: any) => c._id);
    await Customer.updateOne({ _id: (customers[i] as any)._id }, { $addToSet: { following: { $each: next } } });
  }

  /* ── reps, parts ── */
  const reps = await SalesRep.insertMany(load("salesReps").map((r) => ({
    legacyId: r.legacyId, firstName: r.firstName, lastName: r.lastName, email: r.email, phone: r.phone,
    hireDate: new Date(r.hireDate), endDate: r.endDate ? new Date(r.endDate) : undefined,
    baseSalary: r.baseSalary, commRate: r.commRate, jobClass: r.jobClass, branch: r.branch,
  })));
  const repByLegacy = new Map(reps.map((r: any) => [r.legacyId, r]));

  const rawParts = load("parts");
  const rawServices = load("services");
  const used = new Map<number, number>();            // replicate the SQL "stock_quantity - quantity_used" updates
  rawServices.forEach((s) => s.parts.forEach((p: any) => used.set(p.partLegacyId, (used.get(p.partLegacyId) ?? 0) + p.quantityUsed)));
  const parts = await Part.insertMany(rawParts.map((p) => ({
    legacyId: p.legacyId, name: p.name, description: p.description, manufacturer: p.manufacturer,
    unitPrice: p.unitPrice, stockQuantity: p.stockQuantity - (used.get(p.legacyId) ?? 0),
  })));
  const partByLegacy = new Map(parts.map((p: any) => [p.legacyId, p]));

  /* ── cars (status = SOLD for every car with a sale, as the SQL UPDATEs did) ── */
  const rawSales = load("sales");
  const soldIds = new Set(rawSales.map((s) => s.carLegacyId));
  const cars = await Car.insertMany(load("cars").map((c) => ({
    ...c, status: soldIds.has(c.legacyId) ? "SOLD" : c.status,
  })));
  const carByLegacy = new Map(cars.map((c: any) => [c.legacyId, c]));

  /* ── sales (+ a purchase post for each so feeds start alive) ── */
  for (const s of rawSales) {
    const car: any = carByLegacy.get(s.carLegacyId), cust: any = custByLegacy.get(s.customerLegacyId), rep: any = repByLegacy.get(s.repLegacyId);
    const saleDate = s.saleDate === "NOW" ? new Date() : new Date(s.saleDate);
    await Sale.create({
      legacyId: s.legacyId, carId: car._id, customerId: cust._id, repId: rep._id, saleDate, salePrice: s.salePrice,
      snapshot: { make: car.make, model: car.model, year: car.year, vin: car.vin,
        customerName: `${cust.firstName} ${cust.lastName}`, repName: `${pretty(rep.firstName)} ${pretty(rep.lastName)}` },
    });
    const label = `${car.year} ${car.make} ${car.model}`;
    await Post.create({ authorId: cust._id, kind: "purchase", carId: car._id, carLabel: label, carVin: car.vin,
      text: `Just picked up my new ${label}!`, createdAt: saleDate, updatedAt: saleDate });
  }

  /* ── services with embedded parts (SQL Service_parts junction table) ── */
  await Service.insertMany(rawServices.map((s) => ({
    legacyId: s.legacyId, carId: (carByLegacy.get(s.carLegacyId) as any)._id, serviceDate: new Date(s.serviceDate),
    description: s.description, totalCost: s.totalCost,
    parts: s.parts.map((sp: any) => {
      const p: any = partByLegacy.get(sp.partLegacyId);
      return { partId: p._id, partName: p.name, manufacturer: p.manufacturer, unitPrice: p.unitPrice, quantityUsed: sp.quantityUsed };
    }),
  })));

  /* ── a handful of sample reviews so ratings aren't empty ── */
  const sampleReviews: [string, number, number, string][] = [
    ["Michelin", 1006, 5, "Quiet and grippy. Four of these made my commute noticeably smoother."],
    ["Dunlop", 1011, 3, "Fine for the price, but they wore faster than I expected."],
    ["Brembo", 1003, 5, "Stops hard with almost no dust."],
    ["Bosch", 1000, 4, "Solid filter, easy fit."],
  ];
  for (const [maker, partLegacy, rating, text] of sampleReviews) {
    const p: any = partByLegacy.get(partLegacy);
    const a: any = customers[Math.floor(Math.random() * customers.length)];
    await Review.create({ targetType: "part", targetId: p._id, authorId: a._id, rating, text });
    await Part.updateOne({ _id: p._id }, { ratingAvg: rating, ratingCount: 1 });
  }
  const carReviews: [number, number, string][] = [
    [1024, 5, "Silent, fast, and the screen is huge. Worth every dollar."],
    [1004, 4, "Roomy and efficient. Wish the infotainment were quicker."],
  ];
  for (const [carLegacy, rating, text] of carReviews) {
    const c: any = carByLegacy.get(carLegacy);
    const a: any = customers[Math.floor(Math.random() * customers.length)];
    await Review.create({ targetType: "car", targetId: c._id, authorId: a._id, rating, text });
    await Car.updateOne({ _id: c._id }, { ratingAvg: rating, ratingCount: 1 });
  }

  await Promise.all([Car, Customer, Part, Sale, Review].map((m: any) => m.syncIndexes()));
  console.log(`Done: ${customers.length} customers, ${reps.length} reps, ${cars.length} cars, ${parts.length} parts, ${rawSales.length} sales, ${rawServices.length} services.`);
  console.log(`Demo login: alan.s@gmail.com / ${DEMO_PASSWORD}`);
  await mongoose.disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
