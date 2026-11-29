# SQL → MongoDB conversion

Source: `Create Tables.txt`, the Insert scripts and the ERD (`ZK_AUTO_DEALER_ERD_08182025.png`).  
Target: the Mongoose models in `server/src/models/index.ts`.

## Mapping at a glance

| SQL table | MongoDB collection | How it changed |
|---|---|---|
| `Auto_customers` | `customers` | Address columns embedded as `address{}`. Self-FK `referred` → `referredBy` (ObjectId). Added login/social fields: `username`, `passwordHash`, `bio`, `avatarColor`, `following[]`, `favoriteCars[]`, `favoriteParts[]`. |
| `Sales_reps` | `salesreps` | 1:1 field mapping. `comm_rate` default 0.03 kept. |
| `Cars` | `cars` | 1:1 mapping. Added `ratingAvg`, `ratingCount`. |
| `Sales` | `sales` | Foreign keys become ObjectId refs. `car_id UNIQUE` is kept as a unique index. Adds a `snapshot{}` (car, buyer, rep names) so the live feed needs no joins. |
| `Parts` | `parts` | 1:1 mapping. Added `ratingAvg`, `ratingCount`. |
| `Services` + `Service_parts` | `services` | **The junction table is embedded** as `parts[]` inside each service. |
| *(new)* | `partorders` | Parts purchasing (the SQL schema only tracked parts used in services). |
| *(new)* | `posts`, `comments` | Social feed. |
| *(new)* | `reviews` | Ratings and comments for cars and parts. One per user per item (unique index). |

Collection names are Mongoose's automatic pluralised, lower-cased model names.

## Design decisions

**Embed when data is read together and owned by one parent.** `Service_parts` only exists to say "this service used these parts", and it's always read with its service. It becomes an array of `{ partId, partName, manufacturer, unitPrice, quantityUsed }`. The part name and price are copied in so a service record keeps the price at the time, even if `parts.unitPrice` changes later. It also replaces the SQL `UPDATE Services SET total_cost = SUM(...)` step: `totalCost` is stored on the service and computed when the document is written.

**Reference when entities have their own life.** Customers, cars, reps and parts are referenced by `ObjectId` from `sales`, `services`, `partorders` and `posts`.

**Denormalise only for the hot path.** `sales.snapshot` and `posts.carLabel/carVin` are copies that make the feed a single query. They are history (names at time of sale), so they don't need to follow later edits.

**Atomic operations replace SQL transactions.** A car can only sell once. The purchase endpoint runs `findOneAndUpdate({ _id, status: "AVAILABLE" }, { status: "SOLD" })`. Only one request can win; the loser gets a 409. Parts orders do the same with `stockQuantity: { $gte: qty }` and `$inc`, restoring earlier lines if a later one fails. (Multi-document transactions are available on Atlas too, but they aren't needed here.)

**Constraints moved into the schema.** SQL `CHECK` constraints became Mongoose `enum` / `min` validators:

| SQL constraint | Mongoose |
|---|---|
| `cars_condition_ck` NEW/USED | `condition: { enum: ["NEW","USED"] }` |
| `cars_status_ck` | `status: { enum: [AVAILABLE, SOLD, IN SERVICE, RESERVED] }` |
| `cars_engine_ck` | `engine: { enum: ["GASOLINE","ELECTRIC"] }` |
| `auto_customers_region_ck` | `region: { enum: [N, NW, NE, S, SE, SW, W, E, M] }` |
| `sales_reps_base_salary_ck` > 0 | `baseSalary: { min: 0.01 }` |
| `parts_unit_price_ck` > 0 | `unitPrice: { min: 0.01 }` |
| `UNIQUE(cust_email)` / `UNIQUE(vin)` / `UNIQUE(car_id)` on sales | unique indexes |
| `ON DELETE CASCADE` | not automatic in MongoDB; handled in code where relevant (deleting a post removes its comments) |

**Legacy IDs.** Each converted document keeps its old numeric key as `legacyId` (customers/reps/cars/parts start at 1000, as in your identity columns) so you can trace any record back to the SQL data.

## Example documents

`cars`
```json
{
  "_id": "665f…",
  "legacyId": 1004,
  "vin": "2T1KY30E45C429069",
  "make": "TOYOTA", "model": "RAV4", "year": 2025, "color": "RED",
  "mileage": 100, "condition": "NEW", "price": 29550,
  "status": "SOLD", "engine": "GASOLINE", "country": "JP",
  "ratingAvg": 4, "ratingCount": 1
}
```

`services` (with the former `Service_parts` rows embedded)
```json
{
  "legacyId": 1,
  "carId": "665f…",
  "serviceDate": "2025-08-05T00:00:00.000Z",
  "description": "OIL CHANGE AND TIRE ROTATION",
  "totalCost": 643.5,
  "parts": [
    { "partId": "665f…", "partName": "OIL FILTER", "manufacturer": "BOSCH", "unitPrice": 15.5, "quantityUsed": 1 },
    { "partId": "665f…", "partName": "TIRE (ALL-SEASON)", "manufacturer": "BRIDGESTONE", "unitPrice": 157, "quantityUsed": 4 }
  ]
}
```

`customers`
```json
{
  "legacyId": 1004,
  "firstName": "David", "lastName": "Bowie",
  "email": "davidbowie@outlook.com", "phone": "518-997-9966", "region": "NE",
  "address": { "street": "115 Centre St", "city": "Chestertown", "state": "NY", "zip": "12817" },
  "referredBy": "665f…",
  "username": "david.bowie",
  "following": ["665f…"], "favoriteCars": [], "favoriteParts": []
}
```

## Indexes

| Collection | Index | Purpose |
|---|---|---|
| customers | `email` (unique, sparse), `username` (unique, sparse), `legacyId` | login, profile lookup |
| cars | `vin` (unique), `make`, `status`, text on make/model/color | lot search and filters |
| sales | `carId` (unique), `customerId` | one sale per car; purchase history |
| services | `carId` | service history |
| posts | `authorId`, `createdAt` (desc) | feed queries |
| comments | `postId` | comment threads |
| reviews | `(targetType, targetId, createdAt)`; unique `(targetType, targetId, authorId)` | review lists; one review per user |

## Regenerating the seed data

If you change the SQL scripts, rebuild the JSON and reseed:

```bash
python tools/sql_to_json.py <folder-with-your-sql-txt-files> server/src/seed/data
npm run seed
```

The script expects the file names `Insert_Sample_Data_customer__rep__car_.txt`, `Insert_Sample_Data__sales__parts_.txt` and `Insert_Sample_Data_services__service_parts.txt`.

## Your original SQL queries in MongoDB

The 20 demonstration queries in `Queries.txt` map onto MongoDB like this, if you'd like to practice:

| SQL idea | MongoDB equivalent |
|---|---|
| `WHERE … ORDER BY` (Q1–2) | `db.cars.find({condition:"NEW", price:{$lt:50000}}).sort({price:-1})` |
| Joins (Q3–7) | `$lookup` in an aggregation, or use the embedded `snapshot` fields |
| `GROUP BY / HAVING` (Q11–15) | `$group` followed by `$match` |
| Subqueries (Q16–20) | a second query, `$lookup`, or `$setWindowFields` |
| `MINUS` (Q8) | `$lookup` + `$match` on an empty array |

Example for Q13 (sales and commission per rep):

```js
db.sales.aggregate([
  { $lookup: { from: "salesreps", localField: "repId", foreignField: "_id", as: "rep" } },
  { $unwind: "$rep" },
  { $group: {
      _id: { $concat: ["$rep.firstName", " ", "$rep.lastName"] },
      salesCount: { $sum: 1 },
      revenue: { $sum: "$salePrice" },
      commission: { $sum: { $multiply: ["$salePrice", "$rep.commRate"] } } } },
  { $sort: { revenue: -1 } }
])
```
