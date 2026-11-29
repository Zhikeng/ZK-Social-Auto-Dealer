"""
Converts the ZK Auto Dealer Oracle INSERT scripts into JSON seed files.
Usage:  python tools/sql_to_json.py <folder-with-sql-txt-files> <output-folder>
Legacy numeric IDs are preserved (as `legacyId`) so the seed script can rebuild relationships
with MongoDB ObjectIds.
"""
import re, sys, json, os
from datetime import datetime

src, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)

def read(name):
    return open(os.path.join(src, name), encoding="utf-8", errors="ignore").read()

def split_values(s):
    """split a SQL VALUES(...) body on top-level commas, honoring quotes and parentheses"""
    parts, cur, depth, q = [], "", 0, False
    for ch in s:
        if ch == "'": q = not q
        if not q:
            if ch == "(": depth += 1
            elif ch == ")": depth -= 1
            elif ch == "," and depth == 0:
                parts.append(cur.strip()); cur = ""; continue
        cur += ch
    parts.append(cur.strip())
    return parts

def val(tok, default=None):
    t = tok.strip()
    if t.upper() == "NULL": return None
    if t.upper() == "DEFAULT": return default
    m = re.match(r"TO_DATE\('([^']+)'", t, re.I)
    if m: return datetime.strptime(m.group(1).title(), "%d-%b-%Y").date().isoformat()
    if re.match(r"TO_DATE\(SYSDATE", t, re.I): return "NOW"
    if t.startswith("'"): return t.strip("'")
    return float(t) if "." in t else int(t)

def rows(text, table):
    pat = re.compile(r"INSERT INTO %s\s*\(([^)]*)\)\s*VALUES\s*\((.*?)\);" % table, re.I | re.S)
    for cols, body in pat.findall(text):
        cols = [c.strip() for c in cols.split(",")]
        vals = split_values(body.replace("\r", " ").replace("\n", " "))
        yield dict(zip(cols, vals))

people = read("Insert_Sample_Data_customer__rep__car_.txt")
sp = read("Insert_Sample_Data__sales__parts_.txt")
sv = read("Insert_Sample_Data_services__service_parts.txt")

customers = []
for i, r in enumerate(rows(people, "Auto_customers")):
    customers.append(dict(legacyId=1000+i, firstName=val(r["cust_fname"]), lastName=val(r["cust_lname"]),
        email=val(r["cust_email"]), street=val(r["cust_address"]), city=val(r["cust_city"]),
        state=val(r["cust_state"]), zip=val(r["cust_zip"]), phone=val(r["cust_phone"]),
        referredLegacyId=val(r["referred"]), region=val(r["region"])))

reps = []
for i, r in enumerate(rows(people, "Sales_reps")):
    reps.append(dict(legacyId=1000+i, firstName=val(r["rep_fname"]), lastName=val(r["rep_lname"]),
        email=val(r["rep_email"]), phone=val(r["rep_phone"]), hireDate=val(r["hire_date"]),
        endDate=val(r["end_date"]), baseSalary=val(r["base_salary"]), commRate=val(r["comm_rate"], 0.03),
        jobClass=val(r["job_class"]), branch=val(r["branch"])))

cars = []
for i, r in enumerate(rows(people, "Cars")):
    cars.append(dict(legacyId=1000+i, vin=val(r["vin"]), make=val(r["make"]), model=val(r["model"]),
        year=val(r["year"]), color=val(r["color"]), mileage=val(r["mileage"], 0), condition=val(r["condition"]),
        price=val(r["price"]), status=val(r["status"]), engine=val(r["engine"]), country=val(r["country"])))

parts = []
for i, r in enumerate(rows(sp, "Parts")):
    parts.append(dict(legacyId=1000+i, name=val(r["part_name"]), description=val(r["description"]),
        manufacturer=val(r["manufacturer"]), unitPrice=val(r["unit_price"]), stockQuantity=val(r["stock_quantity"], 0)))

sales = []
for i, r in enumerate(rows(sp, "Sales")):
    sales.append(dict(legacyId=1+i, carLegacyId=val(r["car_id"]), customerLegacyId=val(r["customer_id"]),
        repLegacyId=val(r["rep_id"]), saleDate=val(r["sale_date"]), salePrice=val(r["sale_price"])))

services = []
for i, r in enumerate(rows(sv, "Services")):
    services.append(dict(legacyId=1+i, carLegacyId=val(r["car_id"]), serviceDate=val(r["service_date"]),
        description=val(r["description"]), parts=[]))
for r in rows(sv, "Service_parts"):
    s = services[val(r["service_id"]) - 1]
    s["parts"].append(dict(partLegacyId=val(r["part_id"]), quantityUsed=val(r["quantity_used"], 1)))
pmap = {p["legacyId"]: p for p in parts}
for s in services:
    s["totalCost"] = round(sum(x["quantityUsed"] * pmap[x["partLegacyId"]]["unitPrice"] for x in s["parts"]), 2)

for name, data in dict(customers=customers, salesReps=reps, cars=cars, parts=parts, sales=sales, services=services).items():
    json.dump(data, open(os.path.join(out, name + ".json"), "w"), indent=2)
    print(name, len(data))
