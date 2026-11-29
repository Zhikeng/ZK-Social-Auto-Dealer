import mongoose, { Schema, Types } from "mongoose";

const opts = { timestamps: true } as const;
const oid = (ref: string, extra: object = {}) => ({ type: Schema.Types.ObjectId, ref, ...extra });

/* ───────────── customers  (SQL: Auto_customers + social profile) ───────────── */
const customerSchema = new Schema(
  {
    legacyId: { type: Number, index: true },            // original customer_id
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    phone: String,
    address: {                                           // cust_address, cust_city, cust_state, cust_zip embedded
      street: String, city: String, state: { type: String, maxlength: 2 }, zip: { type: String, maxlength: 5 },
    },
    region: { type: String, enum: ["N", "NW", "NE", "S", "SE", "SW", "W", "E", "M"] },
    referredBy: oid("Customer"),                         // SQL self-referencing FK `referred`
    // ── social / auth additions ──
    username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    avatarColor: { type: String, default: "#1F5FBF" },
    bio: { type: String, default: "", maxlength: 280 },
    following: [oid("Customer")],                        // who this user follows
    favoriteCars: [oid("Car")],
    favoriteParts: [oid("Part")],
  },
  opts
);

/* ───────────── salesReps  (SQL: Sales_reps) ───────────── */
const salesRepSchema = new Schema(
  {
    legacyId: { type: Number, index: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: String,
    phone: String,
    hireDate: { type: Date, required: true },
    endDate: Date,
    baseSalary: { type: Number, min: 0.01 },
    commRate: { type: Number, default: 0.03 },
    jobClass: String,
    branch: String,
  },
  opts
);

/* ───────────── cars  (SQL: Cars) ───────────── */
const carSchema = new Schema(
  {
    legacyId: { type: Number, index: true },
    vin: { type: String, required: true, unique: true, minlength: 17, maxlength: 17 },
    make: { type: String, required: true, index: true },
    model: { type: String, required: true },
    year: { type: Number, required: true },
    color: String,
    mileage: { type: Number, default: 0 },
    condition: { type: String, enum: ["NEW", "USED"], required: true },
    price: { type: Number, required: true },
    status: { type: String, enum: ["AVAILABLE", "SOLD", "IN SERVICE", "RESERVED"], default: "AVAILABLE", required: true, index: true },
    engine: { type: String, enum: ["GASOLINE", "ELECTRIC"], required: true },
    country: { type: String, maxlength: 2 },
    // ── additions for the storefront / social side ──
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  opts
);
carSchema.index({ make: "text", model: "text", color: "text" });

/* ───────────── sales  (SQL: Sales) ───────────── */
const saleSchema = new Schema(
  {
    legacyId: Number,
    carId: oid("Car", { required: true, unique: true }), // SQL UNIQUE(car_id): a car sells once
    customerId: oid("Customer", { required: true, index: true }),
    repId: oid("SalesRep", { required: true }),
    saleDate: { type: Date, required: true },
    salePrice: { type: Number, required: true },
    // denormalised snapshot so the live feed never needs 3 joins
    snapshot: {
      make: String, model: String, year: Number, vin: String,
      customerName: String, repName: String,
    },
  },
  opts
);

/* ───────────── parts  (SQL: Parts) ───────────── */
const partSchema = new Schema(
  {
    legacyId: { type: Number, index: true },
    name: { type: String, required: true },
    description: String,
    manufacturer: String,
    unitPrice: { type: Number, required: true, min: 0.01 },
    stockQuantity: { type: Number, default: 0, required: true, min: 0 },
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  opts
);
partSchema.index({ name: "text", description: "text", manufacturer: "text" });

/* ───────────── services  (SQL: Services + Service_parts embedded) ───────────── */
const serviceSchema = new Schema(
  {
    legacyId: Number,
    carId: oid("Car", { required: true, index: true }),
    serviceDate: { type: Date, required: true },
    description: String,
    totalCost: { type: Number, default: 0, required: true },
    // SQL junction table Service_parts becomes an embedded array
    parts: [
      {
        _id: false,
        partId: oid("Part", { required: true }),
        partName: String,
        manufacturer: String,
        unitPrice: Number,
        quantityUsed: { type: Number, default: 1, required: true },
      },
    ],
  },
  opts
);

/* ───────────── NEW: partOrders (parts purchasing) ───────────── */
const partOrderSchema = new Schema(
  {
    customerId: oid("Customer", { required: true, index: true }),
    items: [
      {
        _id: false,
        partId: oid("Part", { required: true }),
        partName: String, manufacturer: String,
        unitPrice: Number, quantity: Number,
      },
    ],
    total: { type: Number, required: true },
  },
  opts
);

/* ───────────── NEW: posts (social feed) ───────────── */
const postSchema = new Schema(
  {
    authorId: oid("Customer", { required: true, index: true }),
    kind: { type: String, enum: ["experience", "checkin", "recommendation", "purchase", "parts"], default: "experience" },
    text: { type: String, default: "", maxlength: 1000 },
    imageUrl: String,
    carId: oid("Car"),
    carLabel: String,                                    // e.g. "2025 TOYOTA RAV4" (snapshot)
    carVin: String,
    checkIn: { place: String, lat: Number, lon: Number },
    likes: [oid("Customer")],
    commentCount: { type: Number, default: 0 },
  },
  opts
);
postSchema.index({ createdAt: -1 });

/* ───────────── NEW: comments ───────────── */
const commentSchema = new Schema(
  {
    postId: oid("Post", { required: true, index: true }),
    authorId: oid("Customer", { required: true }),
    text: { type: String, required: true, maxlength: 500 },
  },
  opts
);

/* ───────────── NEW: reviews (cars + parts) ───────────── */
const reviewSchema = new Schema(
  {
    targetType: { type: String, enum: ["car", "part"], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    authorId: oid("Customer", { required: true }),
    rating: { type: Number, min: 1, max: 5, required: true },
    text: { type: String, maxlength: 1000, default: "" },
  },
  opts
);
reviewSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
reviewSchema.index({ targetType: 1, targetId: 1, authorId: 1 }, { unique: true }); // one review per user per item

const model = (name: string, s: Schema) =>
  (mongoose.models[name] ?? mongoose.model(name, s)) as mongoose.Model<any>;

export const Customer = model("Customer", customerSchema);
export const SalesRep = model("SalesRep", salesRepSchema);
export const Car = model("Car", carSchema);
export const Sale = model("Sale", saleSchema);
export const Part = model("Part", partSchema);
export const Service = model("Service", serviceSchema);
export const PartOrder = model("PartOrder", partOrderSchema);
export const Post = model("Post", postSchema);
export const Comment = model("Comment", commentSchema);
export const Review = model("Review", reviewSchema);

export type ObjectId = Types.ObjectId;
