"""
DFW Housing Market Dashboard — Free Public Data Refresh Pipeline
Zero third-party dependencies (Python 3.10+ standard library only).

Pulls live, freely available public datasets for all ZIP codes (ZCTAs) within
100 miles of Downtown Dallas (32.7767, -96.7970), including Southern Oklahoma
(e.g., Lake Texoma / Durant / Ardmore):
  1. U.S. Census TIGERweb — 2020 ZCTA polygons, centroids, 2020 population
  2. Zillow Research — ZHVI, ZORI, Median Sale Price, Sale-to-List, % Above List,
     % Price Cuts, 12-Mo ZHVF Forecast (ZIP level)
  3. Realtor.com Economic Research — Active Inventory, Median List Price, $/SqFt,
     Days on Market, Price Cuts, New Listings, Pending Ratio (ZIP history + current)
  4. U.S. Census 2024 ACS 5-Year Summary Files — Median Household Income,
     Population, Median Gross Rent, Vacancy Rate, Owner/Renter Share (no API key)
  5. Freddie Mac PMMS — Latest 30-Year Fixed Mortgage Rate

Usage:
  python refresh_data.py                # Full historical refresh
  python refresh_data.py --refresh-geo  # Also re-download ZCTA polygons
"""

import argparse
import csv
import datetime as dt
import io
import json
import math
import statistics
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
DALLAS_LAT = 32.7767
DALLAS_LON = -96.7970
RADIUS_MILES = 100.0

# Bounding box generously covering 100 miles around Downtown Dallas (~1.5 deg lat, ~1.8 deg lon)
BBOX = (-98.65, 31.25, -94.95, 34.30)

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "web" / "data"
ZIPS_DIR = DATA_DIR / "zips"
GEOJSON_PATH = DATA_DIR / "dfw_zctas.geojson"
COUNTIES_GEOJSON_PATH = DATA_DIR / "dfw_counties.geojson"
ISDS_GEOJSON_PATH = DATA_DIR / "dfw_isds.geojson"
SUMMARY_PATH = DATA_DIR / "summary.json"
TIMELINE_PATH = DATA_DIR / "timeline.json"

UA_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) DFW-Housing-Dashboard/1.0"
}

TIGERWEB_ZCTA_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
    "PUMA_TAD_TAZ_UGA_ZCTA/MapServer/11/query"
)
TIGERWEB_COUNTY_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
    "State_County/MapServer/55/query"
)
TIGERWEB_ISD_URL = (
    "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/"
    "School/MapServer/0/query"
)
CENSUS_BPS_BASE = "https://www2.census.gov/econ/bps/County/"
BLS_API_URL = "https://api.bls.gov/publicAPI/v1/timeseries/data/"

# Curated major TX & Southern OK Lake-Market ZIPs inside the 100-mile DFW radius
LAKE_MARKET_ZIPS = {
    # Lake Texoma (TX & OK)
    "75020", "75021", "75076", "75058", "76245", "76273", "76240",
    "73446", "73439", "73449", "73448", "73432", "74701", "74730", "74733", "74747", "74748",
    # Cedar Creek Lake
    "75124", "75143", "75147", "75148", "75156", "75163",
    # Lake Tawakoni
    "75453", "75472", "75474", "75496", "75169",
    # Lake Granbury & Lake Whitney & Possum Kingdom
    "76048", "76049", "76692", "76634", "76449",
}

ZILLOW_FILES = {
    "zhvi": "https://files.zillowstatic.com/research/public_csvs/zhvi/Zip_zhvi_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv",
    "zori": "https://files.zillowstatic.com/research/public_csvs/zori/Zip_zori_uc_sfrcondomfr_sm_sa_month.csv",
    "sale_price": "https://files.zillowstatic.com/research/public_csvs/median_sale_price/Zip_median_sale_price_uc_sfrcondo_sm_month.csv",
    "sale_to_list": "https://files.zillowstatic.com/research/public_csvs/mean_sale_to_list/Zip_mean_sale_to_list_uc_sfrcondo_sm_month.csv",
    "pct_above_list": "https://files.zillowstatic.com/research/public_csvs/pct_sold_above_list/Zip_pct_sold_above_list_uc_sfrcondo_sm_month.csv",
    "zillow_price_cut": "https://files.zillowstatic.com/research/public_csvs/perc_listings_price_cut/Zip_perc_listings_price_cut_uc_sfrcondo_sm_month.csv",
    "zhvf": "https://files.zillowstatic.com/research/public_csvs/zhvf_growth/Zip_zhvf_growth_uc_sfrcondo_tier_0.33_0.67_sm_sa_month.csv",
}

REALTOR_HISTORY_URL = (
    "https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/"
    "RDC_Inventory_Core_Metrics_Zip_History.csv"
)
REALTOR_CURRENT_URL = (
    "https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/"
    "RDC_Inventory_Core_Metrics_Zip.csv"
)

CENSUS_YEAR = 2024
CENSUS_TABLES = {
    "income": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b19013.dat",
    "population": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b01003.dat",
    "rent": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b25064.dat",
    "vacancy": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b25002.dat",
    "tenure": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b25003.dat",
    "agg_tax": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b25090.dat",
    "agg_val": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b25082.dat",
    "unemp": f"https://www2.census.gov/programs-surveys/acs/summary_file/{CENSUS_YEAR}/table-based-SF/data/5YRData/acsdt5y{CENSUS_YEAR}-b23025.dat",
}

# 2025/2026 DFW New-Buyer Nominal Tax Stack Estimates (school_rate_pct, non_school_rate_pct, county_homestead_pct)
# Texas statewide mandatory school homestead exemption = $140,000.
TX_SCHOOL_HOMESTEAD_EXEMPTION = 140000.0
TX_COUNTY_TAX_RATES = {
    "Collin County": (1.10, 0.85, 0.05),
    "Dallas County": (1.05, 1.15, 0.20),
    "Denton County": (1.15, 0.90, 0.01),
    "Tarrant County": (1.10, 1.05, 0.00),
    "Rockwall County": (1.12, 0.88, 0.00),
    "Kaufman County": (1.18, 0.95, 0.00),
    "Ellis County": (1.15, 0.92, 0.00),
    "Johnson County": (1.12, 0.90, 0.00),
    "Parker County": (1.08, 0.82, 0.00),
    "Wise County": (1.05, 0.80, 0.00),
    "Grayson County": (1.10, 0.88, 0.00),
    "Hunt County": (1.10, 0.90, 0.00),
}
TX_DEFAULT_TAX_RATE = (1.10, 0.90, 0.00)
OK_DEFAULT_TAX_RATE_PCT = 0.85

FREDDIE_PMMS_URL = "https://www.freddiemac.com/pmms/docs/PMMS_history.csv"


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def log(msg: str):
    ts = dt.datetime.now().strftime("%H:%M:%S")
    print(f"[{ts}] {msg}", flush=True)


def haversine_miles(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 3958.7613
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def to_float(val):
    if val is None:
        return None
    s = str(val).strip()
    if not s or s in ("", "NA", "null", "None", ".", "-666666666", "-555555555"):
        return None
    try:
        v = float(s)
        if math.isnan(v) or math.isinf(v) or v <= -666666000:
            return None
        return v
    except ValueError:
        return None


def round_opt(val, digits=2):
    return round(val, digits) if val is not None else None


def round_coords(obj, decimals=4):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(c, decimals) for c in obj]
        return [round_coords(item, decimals) for item in obj]
    return obj


def http_open(url: str, timeout: int = 60, retries: int = 3):
    last_err = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=UA_HEADERS)
            return urllib.request.urlopen(req, timeout=timeout)
        except Exception as e:
            last_err = e
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))
    raise last_err


def calc_monthly_pi(price: float, annual_rate_pct: float, down_pct: float = 0.20, years: int = 30) -> float:
    loan = price * (1.0 - down_pct)
    r = (annual_rate_pct / 100.0) / 12.0
    n = years * 12
    if r <= 0:
        return loan / n
    return loan * (r * (1 + r) ** n) / ((1 + r) ** n - 1)


def calc_property_tax(price: float, state: str, county: str, census_eff_pct):
    """Estimate annual & monthly property tax for a new buyer (both with and without TX homestead)."""
    if price is None or price <= 0:
        return None, None, None, None
    if state == "OK":
        rate_pct = census_eff_pct if (census_eff_pct and 0.25 <= census_eff_pct <= 2.0) else OK_DEFAULT_TAX_RATE_PCT
        ann = price * (rate_pct / 100.0)
        return round(ann / 12.0), round(ann / 12.0), round(rate_pct, 2), round(rate_pct, 2)

    school_r, non_school_r, county_hs_pct = TX_COUNTY_TAX_RATES.get(county, TX_DEFAULT_TAX_RATE)
    # If Census existing-owner effective rate is unusually high (e.g., MUD/PID), lift nominal floor
    nom_total = school_r + non_school_r
    if census_eff_pct and census_eff_pct > nom_total * 0.92:
        uplift = min(0.65, census_eff_pct * 1.12 - nom_total)
        non_school_r += max(0.0, uplift)
        nom_total = school_r + non_school_r

    # Investment / No Homestead: full assessed value * nominal rate
    ann_no_hs = price * (nom_total / 100.0)
    # Primary Residence w/ TX $140k school homestead + county optional % exemption on non-school county slice
    school_tax = max(0.0, price - TX_SCHOOL_HOMESTEAD_EXEMPTION) * (school_r / 100.0)
    # Apply optional county homestead exemption to ~30% of non-school stack (county portion)
    non_school_tax = price * (non_school_r / 100.0) * (1.0 - 0.30 * county_hs_pct)
    ann_hs = school_tax + non_school_tax

    eff_hs_pct = (ann_hs / price) * 100.0
    return round(ann_hs / 12.0), round(ann_no_hs / 12.0), round(eff_hs_pct, 2), round(nom_total, 2)


def title_case_city(raw_zip_name: str):
    if not raw_zip_name or "," not in raw_zip_name:
        return None, None
    city_part, state_part = raw_zip_name.rsplit(",", 1)
    city = " ".join(w.capitalize() for w in city_part.strip().split())
    state = state_part.strip().upper()
    return city, state


def point_in_ring(lon: float, lat: float, ring: list) -> bool:
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if ((yi > lat) != (yj > lat)) and (lon < (xj - xi) * (lat - yi) / ((yj - yi) or 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def point_in_geom(lon: float, lat: float, geom: dict) -> bool:
    if not geom:
        return False
    gtype = geom.get("type")
    coords = geom.get("coordinates", [])
    if gtype == "Polygon":
        if not coords or not point_in_ring(lon, lat, coords[0]):
            return False
        for hole in coords[1:]:
            if point_in_ring(lon, lat, hole):
                return False
        return True
    if gtype == "MultiPolygon":
        for poly in coords:
            if poly and point_in_ring(lon, lat, poly[0]):
                if not any(point_in_ring(lon, lat, hole) for hole in poly[1:]):
                    return True
    return False


# ---------------------------------------------------------------------------
# Step 1b: Census TIGERweb County Polygons + ZIP->County Spatial Mapping
# ---------------------------------------------------------------------------
STATE_FIPS_ABBR = {"48": "TX", "40": "OK", "05": "AR", "22": "LA"}


def load_or_fetch_counties(zctas: dict, force_refresh: bool = False):
    if COUNTIES_GEOJSON_PATH.exists() and not force_refresh:
        log(f"Loading cached County boundaries from {COUNTIES_GEOJSON_PATH.name}...")
        with open(COUNTIES_GEOJSON_PATH, "r", encoding="utf-8") as f:
            gj = json.load(f)
    else:
        log("Fetching 2020 County boundaries from U.S. Census TIGERweb...")
        bbox_str = f"{BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]}"
        params = urllib.parse.urlencode({
            "geometry": bbox_str,
            "geometryType": "esriGeometryEnvelope",
            "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": "GEOID,STATE,COUNTY,NAME,BASENAME,POP100,HU100,CENTLAT,CENTLON",
            "outSR": "4326",
            "maxAllowableOffset": "0.0025",
            "f": "geojson",
        })
        with http_open(f"{TIGERWEB_COUNTY_URL}?{params}", timeout=60) as resp:
            raw_gj = json.loads(resp.read().decode("utf-8"))

        feats = []
        for feat in raw_gj.get("features", []):
            p = feat.get("properties", {})
            fips = str(p.get("GEOID", "")).zfill(5)
            st_code = str(p.get("STATE", "")).zfill(2)
            st_abbr = STATE_FIPS_ABBR.get(st_code, st_code)
            geom = feat.get("geometry")
            if geom and "coordinates" in geom:
                geom["coordinates"] = round_coords(geom["coordinates"], 4)
            feats.append({
                "type": "Feature",
                "id": fips,
                "properties": {
                    "fips": fips,
                    "name": p.get("NAME") or fips,
                    "basename": p.get("BASENAME") or "",
                    "state": st_abbr,
                    "pop_2020": int(p["POP100"]) if p.get("POP100") is not None else None,
                    "hu_2020": int(p["HU100"]) if p.get("HU100") is not None else None,
                    "lat": round(to_float(p.get("CENTLAT")) or 0.0, 5),
                    "lon": round(to_float(p.get("CENTLON")) or 0.0, 5),
                },
                "geometry": geom,
            })

        # Keep only counties that actually contain >=1 of our 508 DFW ZCTAs
        matched_fips = set()
        for z, g in zctas.items():
            for feat in feats:
                if point_in_geom(g["lon"], g["lat"], feat["geometry"]):
                    matched_fips.add(feat["properties"]["fips"])
                    break

        filtered = [f for f in feats if f["properties"]["fips"] in matched_fips]
        filtered.sort(key=lambda f: f["properties"]["fips"])
        gj = {"type": "FeatureCollection", "features": filtered}
        with open(COUNTIES_GEOJSON_PATH, "w", encoding="utf-8") as f:
            json.dump(gj, f, separators=(",", ":"))
        log(f"Saved {len(filtered)} DFW-area counties to {COUNTIES_GEOJSON_PATH.name}.")

    # Build ZIP -> county FIPS mapping via point-in-polygon
    county_meta = {f["properties"]["fips"]: f["properties"] for f in gj["features"]}
    zip_to_county = {}
    for z, g in zctas.items():
        found = None
        for feat in gj["features"]:
            if point_in_geom(g["lon"], g["lat"], feat["geometry"]):
                found = feat["properties"]["fips"]
                break
        if found is None and gj["features"]:
            # Fallback to nearest county centroid
            found = min(
                gj["features"],
                key=lambda f: haversine_miles(g["lat"], g["lon"], f["properties"]["lat"], f["properties"]["lon"])
            )["properties"]["fips"]
        zip_to_county[z] = found

    log(f"Mapped all {len(zip_to_county)} ZIPs across {len(county_meta)} counties.")
    return county_meta, zip_to_county


# ---------------------------------------------------------------------------
# Step 1c: Census TIGERweb Unified School Districts (ISDs) + ZIP->ISD Mapping
# ---------------------------------------------------------------------------
def shorten_isd_name(raw_name: str) -> str:
    if not raw_name:
        return ""
    return (
        raw_name.replace(" Independent School District", " ISD")
        .replace(" Consolidated Independent School District", " CISD")
        .replace(" Public Schools", " PS")
        .replace(" School District", " SD")
    )


def load_or_fetch_isds(zctas: dict, force_refresh: bool = False):
    if ISDS_GEOJSON_PATH.exists() and not force_refresh:
        log(f"Loading cached School District boundaries from {ISDS_GEOJSON_PATH.name}...")
        with open(ISDS_GEOJSON_PATH, "r", encoding="utf-8") as f:
            gj = json.load(f)
    else:
        log("Fetching Unified School District (ISD) boundaries from U.S. Census TIGERweb...")
        bbox_str = f"{BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]}"
        raw_feats = []
        seen = set()
        offset = 0
        page_size = 100
        while True:
            params = urllib.parse.urlencode({
                "geometry": bbox_str,
                "geometryType": "esriGeometryEnvelope",
                "inSR": "4326",
                "spatialRel": "esriSpatialRelIntersects",
                "outFields": "GEOID,STATE,NAME,CENTLAT,CENTLON",
                "outSR": "4326",
                "maxAllowableOffset": "0.0022",
                "resultOffset": str(offset),
                "resultRecordCount": str(page_size),
                "f": "geojson",
            })
            with http_open(f"{TIGERWEB_ISD_URL}?{params}", timeout=60) as resp:
                page = json.loads(resp.read().decode("utf-8"))
            batch = page.get("features", [])
            if not batch:
                break
            for feat in batch:
                p = feat.get("properties", {})
                gid = str(p.get("GEOID", ""))
                if not gid or gid in seen:
                    continue
                seen.add(gid)
                st_code = str(p.get("STATE", "")).zfill(2)
                st_abbr = STATE_FIPS_ABBR.get(st_code, st_code)
                if st_abbr not in ("TX", "OK"):
                    continue
                geom = feat.get("geometry")
                if geom and "coordinates" in geom:
                    geom["coordinates"] = round_coords(geom["coordinates"], 4)
                full_name = p.get("NAME") or gid
                raw_feats.append({
                    "type": "Feature",
                    "id": gid,
                    "properties": {
                        "geoid": gid,
                        "name": full_name,
                        "short_name": shorten_isd_name(full_name),
                        "state": st_abbr,
                        "lat": round(to_float(p.get("CENTLAT")) or 0.0, 5),
                        "lon": round(to_float(p.get("CENTLON")) or 0.0, 5),
                    },
                    "geometry": geom,
                })
            offset += len(batch)
            if len(batch) < page_size:
                break

        # Keep only ISDs that contain >=1 of our 508 DFW ZCTAs
        matched_gids = set()
        for z, g in zctas.items():
            for feat in raw_feats:
                if point_in_geom(g["lon"], g["lat"], feat["geometry"]):
                    matched_gids.add(feat["properties"]["geoid"])
                    break

        filtered = [f for f in raw_feats if f["properties"]["geoid"] in matched_gids]
        filtered.sort(key=lambda f: f["properties"]["short_name"])
        gj = {"type": "FeatureCollection", "features": filtered}
        with open(ISDS_GEOJSON_PATH, "w", encoding="utf-8") as f:
            json.dump(gj, f, separators=(",", ":"))
        log(f"Saved {len(filtered)} DFW-area School Districts to {ISDS_GEOJSON_PATH.name} ({ISDS_GEOJSON_PATH.stat().st_size / 1e6:.2f} MB).")

    isd_meta = {f["properties"]["geoid"]: f["properties"] for f in gj["features"]}
    zip_to_isd = {}
    for z, g in zctas.items():
        found = None
        for feat in gj["features"]:
            if point_in_geom(g["lon"], g["lat"], feat["geometry"]):
                found = feat["properties"]["geoid"]
                break
        if found is None and gj["features"]:
            found = min(
                gj["features"],
                key=lambda f: haversine_miles(g["lat"], g["lon"], f["properties"]["lat"], f["properties"]["lon"])
            )["properties"]["geoid"]
        zip_to_isd[z] = found

    log(f"Mapped all {len(zip_to_isd)} ZIPs across {len(isd_meta)} School Districts.")
    return isd_meta, zip_to_isd


def classify_corridor(z: str, county: str, state: str, city: str, lat: float, dist_mi: float) -> str:
    if z in LAKE_MARKET_ZIPS:
        return "Lake Markets (Texoma / Cedar Creek / Tawakoni)"
    c_low = (city or "").lower()
    if county == "Dallas County":
        if dist_mi <= 10.5:
            return "Urban Core (Dallas)"
        if lat >= 32.90 or c_low in ("richardson", "addison", "carrollton", "coppell", "plano", "garland", "sachse", "rowlett"):
            return "North Dallas / Plano / Richardson"
        return "Dallas Suburbs (South & East)"
    if county == "Collin County":
        if c_low in ("plano", "richardson", "dallas", "murphy", "allen", "parker", "sachse"):
            return "North Dallas / Plano / Richardson"
        return "Collin Growth Corridor"
    if county == "Denton County":
        return "Denton / US-380 Corridor"
    if county == "Tarrant County":
        return "Tarrant / Mid-Cities / Fort Worth"
    if county in ("Rockwall County", "Kaufman County"):
        return "East Growth (Rockwall / Kaufman)"
    if county in ("Ellis County", "Johnson County"):
        return "South Growth (Ellis / Johnson)"
    return "Outer Ring (TX & Southern OK)"


# ---------------------------------------------------------------------------
# Step 5b: Census Building Permits Survey (County-level YTD & Annual)
# ---------------------------------------------------------------------------
def _parse_bps_file(url: str, target_fips: set):
    out = {}
    with http_open(url, timeout=40) as resp:
        text = resp.read().decode("utf-8", errors="replace")
    reader = csv.reader(io.StringIO(text))
    for row in reader:
        if len(row) < 18:
            continue
        st = row[1].strip()
        co = row[2].strip()
        if not (st.isdigit() and co.isdigit()):
            continue
        fips = f"{int(st):02d}{int(co):03d}"
        if fips not in target_fips:
            continue
        u1 = to_float(row[7]) or 0.0
        u2 = to_float(row[10]) or 0.0
        u34 = to_float(row[13]) or 0.0
        u5 = to_float(row[16]) or 0.0
        mf = u2 + u34 + u5
        out[fips] = {
            "sf": int(round(u1)),
            "mf": int(round(mf)),
            "total": int(round(u1 + mf)),
        }
    return out


def fetch_county_permits(target_fips: set):
    import re
    log("Fetching Census Building Permits Survey (county YTD & annual)...")
    permits = {}
    meta = {"ytd_label": None, "ytd_months": 12}
    try:
        with http_open(CENSUS_BPS_BASE, timeout=25) as resp:
            html = resp.read().decode("utf-8", errors="replace")
        ytd_files = sorted(set(re.findall(r"co(\d{2})(\d{2})y\.txt", html)))
        ann_files = sorted(set(re.findall(r"co(20\d{2})a\.txt", html)))

        cur_ytd, prev_ytd = {}, {}
        if ytd_files:
            yy, mm = ytd_files[-1]
            cur_yr = 2000 + int(yy)
            ytd_m = int(mm)
            meta["ytd_label"] = f"{cur_yr}-{mm} YTD"
            meta["ytd_months"] = ytd_m
            cur_file = f"co{yy}{mm}y.txt"
            prev_yy = f"{int(yy) - 1:02d}"
            prev_file = f"co{prev_yy}{mm}y.txt"
            cur_ytd = _parse_bps_file(CENSUS_BPS_BASE + cur_file, target_fips)
            try:
                prev_ytd = _parse_bps_file(CENSUS_BPS_BASE + prev_file, target_fips)
            except Exception:
                prev_ytd = {}
            log(f"  Census BPS YTD ({cur_file}): {len(cur_ytd)} counties matched")

        ann_latest, ann_prev = {}, {}
        if ann_files:
            y_last = ann_files[-1]
            meta["ann_latest_year"] = int(y_last)
            ann_latest = _parse_bps_file(CENSUS_BPS_BASE + f"co{y_last}a.txt", target_fips)
            if len(ann_files) >= 2:
                y_prev = ann_files[-2]
                ann_prev = _parse_bps_file(CENSUS_BPS_BASE + f"co{y_prev}a.txt", target_fips)
            log(f"  Census BPS Annual ({y_last}): {len(ann_latest)} counties matched")

        for fips in target_fips:
            c = cur_ytd.get(fips) or ann_latest.get(fips) or {}
            p = prev_ytd.get(fips) or ann_prev.get(fips) or {}
            sf_cur = c.get("sf")
            mf_cur = c.get("mf")
            tot_cur = c.get("total")
            sf_prev = p.get("sf")
            tot_prev = p.get("total")
            sf_yoy = ((sf_cur - sf_prev) / sf_prev * 100.0) if (sf_cur is not None and sf_prev and sf_prev > 0) else None
            tot_yoy = ((tot_cur - tot_prev) / tot_prev * 100.0) if (tot_cur is not None and tot_prev and tot_prev > 0) else None
            permits[fips] = {
                "sf_permits_ytd": sf_cur,
                "mf_permits_ytd": mf_cur,
                "total_permits_ytd": tot_cur,
                "sf_permits_yoy_pct": round_opt(sf_yoy, 1),
                "total_permits_yoy_pct": round_opt(tot_yoy, 1),
                "total_permits_prev_ann": ann_latest.get(fips, {}).get("total"),
                "sf_permits_prev_ann": ann_latest.get(fips, {}).get("sf"),
            }
    except Exception as e:
        log(f"  [WARN] Census Building Permits fetch failed: {e}")
    return permits, meta


# ---------------------------------------------------------------------------
# Step 5c: BLS LAUS County Monthly Unemployment (Public API v1, no key!)
# ---------------------------------------------------------------------------
def fetch_bls_county_unemployment(target_fips: set):
    log(f"Fetching BLS LAUS monthly county unemployment for {len(target_fips)} counties...")
    cur_year = dt.datetime.now().year
    start_year = str(cur_year - 2)
    end_year = str(cur_year)
    fips_list = sorted(target_fips)
    out = {}
    latest_month = None

    # BLS Public API v1 accepts up to 25 series per POST without a key
    for i in range(0, len(fips_list), 25):
        batch = fips_list[i:i + 25]
        series_ids = [f"LAUCN{f}0000000003" for f in batch]
        payload = json.dumps({
            "seriesid": series_ids,
            "startyear": start_year,
            "endyear": end_year,
        }).encode("utf-8")
        try:
            req = urllib.request.Request(
                BLS_API_URL,
                data=payload,
                headers={**UA_HEADERS, "Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                res = json.loads(resp.read().decode("utf-8"))
            if res.get("status") != "REQUEST_SUCCEEDED":
                log(f"  [WARN] BLS batch {i//25 + 1}: {res.get('message')}")
                continue
            for s in res.get("Results", {}).get("series", []):
                sid = s.get("seriesID", "")
                fips = sid[5:10]
                pts = {}
                for row in s.get("data", []):
                    per = row.get("period", "")
                    if not per.startswith("M") or per == "M13":
                        continue
                    ym = f"{row['year']}-{per[1:]}"
                    val = to_float(row.get("value"))
                    if val is not None:
                        pts[ym] = val
                if not pts:
                    continue
                months = sorted(pts.keys())
                m_last = months[-1]
                latest_month = max(latest_month, m_last) if latest_month else m_last
                val_last = pts[m_last]
                y, m = int(m_last[:4]), int(m_last[5:7])
                m_1y = f"{y - 1:04d}-{m:02d}"
                if m_1y in pts:
                    base_1y = pts[m_1y]
                else:
                    # Fallback if a single prior-year BLS month is absent (e.g., Oct 2025 gap)
                    adj = []
                    for dm in (-1, 1):
                        am = m + dm
                        ay = y - 1 + (1 if am > 12 else -1 if am < 1 else 0)
                        am = 1 if am > 12 else 12 if am < 1 else am
                        k = f"{ay:04d}-{am:02d}"
                        if k in pts:
                            adj.append(pts[k])
                    base_1y = (sum(adj) / len(adj)) if adj else None
                yoy_pp = round(val_last - base_1y, 2) if base_1y is not None else None
                out[fips] = {
                    "unemp_rate_pct": round(val_last, 1),
                    "unemp_month": m_last,
                    "unemp_yoy_pp": yoy_pp,
                    "unemp_history": [[mo, pts[mo]] for mo in months],
                }
        except Exception as e:
            log(f"  [WARN] BLS batch {i//25 + 1} failed: {e}")

    log(f"  BLS LAUS: {len(out)} counties loaded (latest {latest_month})")
    return out, latest_month


# ---------------------------------------------------------------------------
# Step 1: Census TIGERweb ZCTA Polygons within 100 miles of Downtown Dallas
# ---------------------------------------------------------------------------
def load_or_fetch_zctas(force_refresh: bool = False) -> dict:
    if GEOJSON_PATH.exists() and not force_refresh:
        log(f"Loading cached ZCTA boundaries from {GEOJSON_PATH.name}...")
        with open(GEOJSON_PATH, "r", encoding="utf-8") as f:
            gj = json.load(f)
        zctas = {}
        for feat in gj["features"]:
            p = feat["properties"]
            zctas[p["zip"]] = p
        log(f"Loaded {len(zctas)} cached ZCTAs within {RADIUS_MILES:.0f} miles of Downtown Dallas.")
        return zctas

    log("Fetching 2020 ZCTA boundaries from U.S. Census TIGERweb (100-mi radius of Downtown Dallas)...")
    features = []
    seen = set()
    offset = 0
    page_size = 100
    bbox_str = f"{BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]}"

    while True:
        params = urllib.parse.urlencode({
            "geometry": bbox_str,
            "geometryType": "esriGeometryEnvelope",
            "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": "ZCTA5,CENTLAT,CENTLON,POP100,HU100,AREALAND",
            "outSR": "4326",
            "maxAllowableOffset": "0.0018",
            "resultOffset": str(offset),
            "resultRecordCount": str(page_size),
            "f": "geojson",
        })
        url = f"{TIGERWEB_ZCTA_URL}?{params}"
        with http_open(url, timeout=60) as resp:
            page = json.loads(resp.read().decode("utf-8"))

        batch = page.get("features", [])
        if not batch:
            break

        for feat in batch:
            props = feat.get("properties", {})
            z = str(props.get("ZCTA5", "")).zfill(5)
            if not z or z in seen:
                continue
            lat = to_float(props.get("CENTLAT"))
            lon = to_float(props.get("CENTLON"))
            if lat is None or lon is None:
                continue
            dist = haversine_miles(DALLAS_LAT, DALLAS_LON, lat, lon)
            if dist <= RADIUS_MILES:
                seen.add(z)
                geom = feat.get("geometry")
                if geom and "coordinates" in geom:
                    geom["coordinates"] = round_coords(geom["coordinates"], 4)
                clean_props = {
                    "zip": z,
                    "lat": round(lat, 5),
                    "lon": round(lon, 5),
                    "dist_mi": round(dist, 1),
                    "pop_2020": int(props["POP100"]) if props.get("POP100") is not None else None,
                    "hu_2020": int(props["HU100"]) if props.get("HU100") is not None else None,
                    "land_sqmi": round((props.get("AREALAND") or 0) / 2589988.11, 2),
                }
                features.append({
                    "type": "Feature",
                    "id": z,
                    "properties": clean_props,
                    "geometry": geom,
                })

        offset += len(batch)
        log(f"  TIGERweb scanned {offset} candidates -> {len(features)} ZCTAs inside {RADIUS_MILES:.0f} mi...")
        if len(batch) < page_size:
            break

    features.sort(key=lambda f: f["properties"]["zip"])
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with open(GEOJSON_PATH, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, separators=(",", ":"))

    log(f"Saved {len(features)} ZCTAs to {GEOJSON_PATH.name} ({GEOJSON_PATH.stat().st_size / 1e6:.2f} MB).")
    return {f["properties"]["zip"]: f["properties"] for f in features}


# ---------------------------------------------------------------------------
# Step 2: Freddie Mac PMMS 30-Year Fixed Mortgage Rate
# ---------------------------------------------------------------------------
def fetch_mortgage_rates() -> dict:
    log("Fetching Freddie Mac PMMS mortgage rate history...")
    monthly = {}
    latest_rate = 6.50
    latest_date = None
    try:
        with http_open(FREDDIE_PMMS_URL, timeout=30) as resp:
            text = resp.read().decode("utf-8", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        for row in reader:
            d_str = (row.get("date") or "").strip()
            r30 = to_float(row.get("pmms30"))
            if not d_str or r30 is None:
                continue
            parts = d_str.split("/")
            if len(parts) == 3:
                m, _, y = int(parts[0]), int(parts[1]), int(parts[2])
                ym = f"{y:04d}-{m:02d}"
                monthly[ym] = r30  # keeps latest week in month
                latest_rate = r30
                latest_date = f"{y:04d}-{m:02d}-{int(parts[1]):02d}"
        log(f"  Freddie Mac latest 30-yr fixed: {latest_rate:.2f}% (as of {latest_date})")
    except Exception as e:
        log(f"  [WARN] Freddie Mac fetch failed ({e}); using fallback {latest_rate:.2f}%")
    return {"latest_rate": latest_rate, "latest_date": latest_date, "monthly": monthly}


# ---------------------------------------------------------------------------
# Step 3: Zillow Research ZIP CSVs (all 7 in parallel)
# ---------------------------------------------------------------------------
def _fetch_one_zillow(key: str, url: str, target_zips: set):
    series_by_zip = {}
    meta_by_zip = {}
    latest_col = None

    with http_open(url, timeout=90) as resp:
        stream = io.TextIOWrapper(resp, encoding="utf-8", errors="replace", newline="")
        reader = csv.reader(stream)
        header = next(reader)
        idx_region = header.index("RegionName")
        idx_city = header.index("City") if "City" in header else None
        idx_state = header.index("State") if "State" in header else None
        idx_county = header.index("CountyName") if "CountyName" in header else None
        idx_metro = header.index("Metro") if "Metro" in header else None

        if key == "zhvf":
            # Columns after BaseDate are forecast horizons (1mo, 3mo, 12mo)
            idx_base = header.index("BaseDate")
            date_cols = [(i, header[i]) for i in range(idx_base + 1, len(header))]
            latest_col = header[idx_base]
            for row in reader:
                if len(row) <= idx_region:
                    continue
                z = row[idx_region].strip().zfill(5)
                if z not in target_zips:
                    continue
                # Last column is the 12-month forecast percentage
                val_12m = to_float(row[date_cols[-1][0]]) if date_cols else None
                base_date = row[idx_base] if idx_base < len(row) else None
                horizon_date = date_cols[-1][1] if date_cols else None
                series_by_zip[z] = {
                    "forecast_12m_pct": val_12m,
                    "base_date": base_date,
                    "horizon_date": horizon_date,
                }
        else:
            date_cols = []
            for i, col in enumerate(header):
                if len(col) == 10 and col[4] == "-" and col[7] == "-":
                    date_cols.append((i, col[:7]))  # YYYY-MM
            if date_cols:
                latest_col = date_cols[-1][1]

            for row in reader:
                if len(row) <= idx_region:
                    continue
                z = row[idx_region].strip().zfill(5)
                if z not in target_zips:
                    continue
                if idx_city is not None:
                    meta_by_zip[z] = {
                        "city": row[idx_city].strip() if idx_city < len(row) else "",
                        "state": row[idx_state].strip() if idx_state and idx_state < len(row) else "",
                        "county": row[idx_county].strip() if idx_county and idx_county < len(row) else "",
                        "metro": row[idx_metro].strip() if idx_metro and idx_metro < len(row) else "",
                    }
                ts = {}
                for i, ym in date_cols:
                    if i < len(row) and row[i]:
                        v = to_float(row[i])
                        if v is not None:
                            ts[ym] = v
                if ts:
                    series_by_zip[z] = ts

    return key, series_by_zip, meta_by_zip, latest_col


def fetch_all_zillow(target_zips: set):
    log("Fetching 7 Zillow Research ZIP-code datasets in parallel...")
    zillow_data = {}
    zillow_meta = {}
    latest_dates = {}

    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = {
            pool.submit(_fetch_one_zillow, k, u, target_zips): k
            for k, u in ZILLOW_FILES.items()
        }
        for fut in as_completed(futs):
            k = futs[fut]
            try:
                key, series, meta, latest = fut.result()
                zillow_data[key] = series
                latest_dates[key] = latest
                for z, m in meta.items():
                    if z not in zillow_meta or not zillow_meta[z].get("city"):
                        zillow_meta[z] = m
                log(f"  Zillow {key:16s}: {len(series):4d} DFW ZIPs (latest {latest})")
            except Exception as e:
                log(f"  [WARN] Zillow {k} failed: {e}")
                zillow_data[k] = {}

    return zillow_data, zillow_meta, latest_dates


# ---------------------------------------------------------------------------
# Step 4: Realtor.com Economic Research ZIP History + Current (streaming)
# ---------------------------------------------------------------------------
def _stream_realtor_csv(url: str, target_zips: set, out_by_zip: dict, name_by_zip: dict) -> int:
    matched = 0
    with http_open(url, timeout=180) as resp:
        stream = io.TextIOWrapper(resp, encoding="utf-8", errors="replace", newline="")
        reader = csv.reader(stream)
        header = next(reader)
        col = {name: i for i, name in enumerate(header)}

        i_ym = col["month_date_yyyymm"]
        i_zip = col["postal_code"]
        i_name = col.get("zip_name")
        i_mlp = col.get("median_listing_price")
        i_act = col.get("active_listing_count")
        i_dom = col.get("median_days_on_market")
        i_new = col.get("new_listing_count")
        i_prc = col.get("price_reduced_count")
        i_prs = col.get("price_reduced_share")
        i_pnd = col.get("pending_listing_count")
        i_pr = col.get("pending_ratio")
        i_ppsf = col.get("median_listing_price_per_square_foot")
        i_sqft = col.get("median_square_feet")

        for row in reader:
            if len(row) <= i_zip:
                continue
            raw_zip = row[i_zip].strip()
            if not raw_zip or not raw_zip[0].isdigit():
                continue
            z = raw_zip.zfill(5)
            if z not in target_zips:
                continue

            ym_raw = row[i_ym].strip()
            if len(ym_raw) != 6 or not ym_raw.isdigit():
                continue
            ym = f"{ym_raw[:4]}-{ym_raw[4:]}"

            if i_name is not None and z not in name_by_zip and i_name < len(row) and row[i_name]:
                name_by_zip[z] = row[i_name].strip()

            rec = {
                "list_price": to_float(row[i_mlp]) if i_mlp is not None and i_mlp < len(row) else None,
                "active_listings": to_float(row[i_act]) if i_act is not None and i_act < len(row) else None,
                "dom": to_float(row[i_dom]) if i_dom is not None and i_dom < len(row) else None,
                "new_listings": to_float(row[i_new]) if i_new is not None and i_new < len(row) else None,
                "price_cut_count": to_float(row[i_prc]) if i_prc is not None and i_prc < len(row) else None,
                "price_cut_share": to_float(row[i_prs]) if i_prs is not None and i_prs < len(row) else None,
                "pending_listings": to_float(row[i_pnd]) if i_pnd is not None and i_pnd < len(row) else None,
                "pending_ratio": to_float(row[i_pr]) if i_pr is not None and i_pr < len(row) else None,
                "list_ppsf": to_float(row[i_ppsf]) if i_ppsf is not None and i_ppsf < len(row) else None,
                "median_sqft": to_float(row[i_sqft]) if i_sqft is not None and i_sqft < len(row) else None,
            }
            out_by_zip.setdefault(z, {})[ym] = rec
            matched += 1
    return matched


def fetch_realtor(target_zips: set):
    realtor_by_zip = {}
    name_by_zip = {}

    log("Streaming Realtor.com ZIP History CSV (filtering to DFW 100-mi ZIPs on the fly)...")
    t0 = time.time()
    n_hist = _stream_realtor_csv(REALTOR_HISTORY_URL, target_zips, realtor_by_zip, name_by_zip)
    log(f"  Realtor History: {n_hist:,} DFW ZIP-month rows across {len(realtor_by_zip)} ZIPs ({time.time() - t0:.1f}s)")

    log("Fetching Realtor.com Current-Month ZIP CSV...")
    n_curr = _stream_realtor_csv(REALTOR_CURRENT_URL, target_zips, realtor_by_zip, name_by_zip)
    latest_ym = max((ym for zmap in realtor_by_zip.values() for ym in zmap.keys()), default=None)
    log(f"  Realtor Current: {n_curr:,} DFW ZIP rows merged (latest month: {latest_ym})")

    return realtor_by_zip, name_by_zip, latest_ym


# ---------------------------------------------------------------------------
# Step 5: U.S. Census 2024 ACS 5-Year Summary Files (No API Key!)
# ---------------------------------------------------------------------------
def _fetch_one_census_table(key: str, url: str, target_zips: set):
    result = {}
    with http_open(url, timeout=90) as resp:
        stream = io.TextIOWrapper(resp, encoding="utf-8", errors="replace")
        header = next(stream).strip().split("|")
        col = {name: i for i, name in enumerate(header)}

        for line in stream:
            # ZCTA lines in 2024 ACS Summary Files begin with 860Z200US{zip}
            if not line.startswith("860"):
                continue
            parts = line.rstrip("\r\n").split("|")
            geoid = parts[0]
            z = geoid[-5:]
            if z not in target_zips:
                continue

            if key == "income":
                result[z] = to_float(parts[col["B19013_E001"]])
            elif key == "population":
                result[z] = to_float(parts[col["B01003_E001"]])
            elif key == "rent":
                result[z] = to_float(parts[col["B25064_E001"]])
            elif key == "vacancy":
                tot = to_float(parts[col["B25002_E001"]])
                vac = to_float(parts[col["B25002_E003"]])
                result[z] = {
                    "housing_units": tot,
                    "vacant_units": vac,
                    "vacancy_rate_pct": round((vac / tot) * 100.0, 2) if tot and tot > 0 and vac is not None else None,
                }
            elif key == "tenure":
                occ = to_float(parts[col["B25003_E001"]])
                own = to_float(parts[col["B25003_E002"]])
                rnt = to_float(parts[col["B25003_E003"]])
                result[z] = {
                    "owner_occ_pct": round((own / occ) * 100.0, 1) if occ and occ > 0 and own is not None else None,
                    "renter_occ_pct": round((rnt / occ) * 100.0, 1) if occ and occ > 0 and rnt is not None else None,
                }
            elif key == "agg_tax":
                result[z] = to_float(parts[col["B25090_E001"]])
            elif key == "agg_val":
                result[z] = to_float(parts[col["B25082_E001"]])
            elif key == "unemp":
                civ_lf = to_float(parts[col["B23025_E003"]])
                unemp = to_float(parts[col["B23025_E005"]])
                result[z] = round((unemp / civ_lf) * 100.0, 1) if civ_lf and civ_lf > 0 and unemp is not None else None
    return key, result


def fetch_census(target_zips: set):
    log(f"Fetching U.S. Census {CENSUS_YEAR} ACS 5-Year ZCTA tables (8 tables in parallel, no API key)...")
    census = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futs = {
            pool.submit(_fetch_one_census_table, k, u, target_zips): k
            for k, u in CENSUS_TABLES.items()
        }
        for fut in as_completed(futs):
            k = futs[fut]
            try:
                key, res = fut.result()
                census[key] = res
                log(f"  Census {key:12s}: {len(res):4d} DFW ZCTAs")
            except Exception as e:
                log(f"  [WARN] Census {k} failed: {e}")
                census[k] = {}
    return census


# ---------------------------------------------------------------------------
# Step 6: Merge, Compute Transparent Derived Ratios & Write JSON Artifacts
# ---------------------------------------------------------------------------
def build_outputs(zctas: dict, county_meta: dict, zip_to_county: dict,
                  isd_meta: dict, zip_to_isd: dict,
                  permits: dict, permits_meta: dict, bls_unemp: dict, bls_latest: str,
                  zillow_data: dict, zillow_meta: dict, zillow_latest: dict,
                  realtor_by_zip: dict, realtor_names: dict, realtor_latest: str,
                  census: dict, mortgage: dict):
    log("Merging datasets and computing transparent derived fundamentals...")
    ZIPS_DIR.mkdir(parents=True, exist_ok=True)

    rate_30y = mortgage["latest_rate"]
    zhvi_all = zillow_data.get("zhvi", {})
    zori_all = zillow_data.get("zori", {})
    sale_all = zillow_data.get("sale_price", {})
    stl_all = zillow_data.get("sale_to_list", {})
    above_all = zillow_data.get("pct_above_list", {})
    zcut_all = zillow_data.get("zillow_price_cut", {})
    zhvf_all = zillow_data.get("zhvf", {})

    # Build county macro summary records first
    ytd_months = permits_meta.get("ytd_months") or 12
    counties_summary = {}
    for fips, cm in sorted(county_meta.items()):
        pm = permits.get(fips, {})
        bu = bls_unemp.get(fips, {})
        pop = cm.get("pop_2020") or 0
        tot_ytd = pm.get("total_permits_ytd")
        ann_tot = (tot_ytd * (12.0 / ytd_months)) if tot_ytd is not None else None
        per_1k = round((ann_tot / pop) * 1000.0, 2) if (ann_tot is not None and pop >= 1000) else None
        counties_summary[fips] = {
            "fips": fips,
            "name": cm["name"],
            "basename": cm["basename"],
            "state": cm["state"],
            "pop_2020": pop,
            "lat": cm["lat"],
            "lon": cm["lon"],
            "sf_permits_ytd": pm.get("sf_permits_ytd"),
            "mf_permits_ytd": pm.get("mf_permits_ytd"),
            "total_permits_ytd": tot_ytd,
            "sf_permits_yoy_pct": pm.get("sf_permits_yoy_pct"),
            "total_permits_yoy_pct": pm.get("total_permits_yoy_pct"),
            "permits_per_1k_pop": per_1k,
            "sf_permits_prev_ann": pm.get("sf_permits_prev_ann"),
            "total_permits_prev_ann": pm.get("total_permits_prev_ann"),
            "unemp_rate_pct": bu.get("unemp_rate_pct"),
            "unemp_month": bu.get("unemp_month"),
            "unemp_yoy_pp": bu.get("unemp_yoy_pp"),
            "unemp_history": bu.get("unemp_history", []),
        }

    summary_zips = {}
    isd_zhvi_by_m = {}
    timeline_zips = {}

    # Build canonical monthly axis for Time-Machine scrubber (2017-01 through latest month)
    all_recent_months = sorted({
        m for zmap in zhvi_all.values() for m in zmap.keys() if m >= "2017-01"
    } | {
        m for zmap in realtor_by_zip.values() for m in zmap.keys() if m >= "2017-01"
    })
    m_to_idx = {m: i for i, m in enumerate(all_recent_months)}
    n_months = len(all_recent_months)

    # For DFW-wide historical benchmarks
    dfw_zhvi_by_m = {}
    dfw_inv_by_m = {}
    dfw_dom_by_m = {}
    dfw_cut_by_m = {}
    dfw_list_by_m = {}

    for z, geo in sorted(zctas.items()):
        zm = zillow_meta.get(z, {})
        c_fips = zip_to_county.get(z)
        c_rec = counties_summary.get(c_fips, {})
        i_gid = zip_to_isd.get(z)
        i_rec = isd_meta.get(i_gid, {})
        city = zm.get("city") or ""
        state = zm.get("state") or c_rec.get("state") or ""
        county = c_rec.get("name") or zm.get("county") or ""
        metro = zm.get("metro") or ""
        if (not city or not state) and z in realtor_names:
            rc, rs = title_case_city(realtor_names[z])
            city = city or (rc or "")
            state = state or (rs or "")
        if not state:
            state = "OK" if z.startswith(("73", "74")) else "TX"

        zhvi_ts = zhvi_all.get(z, {})
        zori_ts = zori_all.get(z, {})
        sale_ts = sale_all.get(z, {})
        stl_ts = stl_all.get(z, {})
        above_ts = above_all.get(z, {})
        zcut_ts = zcut_all.get(z, {})
        zhvf_rec = zhvf_all.get(z, {})
        rdc_ts = realtor_by_zip.get(z, {})

        # --- Zillow ZHVI metrics ---
        zhvi_months = sorted(zhvi_ts.keys())
        curr_zhvi = None
        curr_zhvi_m = None
        zhvi_yoy_pct = None
        zhvi_5y_pct = None
        peak_zhvi = None
        peak_month = None
        peak_to_curr_pct = None

        if zhvi_months:
            curr_zhvi_m = zhvi_months[-1]
            curr_zhvi = zhvi_ts[curr_zhvi_m]
            y, m = int(curr_zhvi_m[:4]), int(curr_zhvi_m[5:7])
            m_1y = f"{y - 1:04d}-{m:02d}"
            m_5y = f"{y - 5:04d}-{m:02d}"
            if m_1y in zhvi_ts and zhvi_ts[m_1y] > 0:
                zhvi_yoy_pct = ((curr_zhvi - zhvi_ts[m_1y]) / zhvi_ts[m_1y]) * 100.0
            if m_5y in zhvi_ts and zhvi_ts[m_5y] > 0:
                zhvi_5y_pct = ((curr_zhvi - zhvi_ts[m_5y]) / zhvi_ts[m_5y]) * 100.0

            post_2020 = [(mo, val) for mo, val in zhvi_ts.items() if mo >= "2020-01"]
            if post_2020:
                peak_month, peak_zhvi = max(post_2020, key=lambda kv: kv[1])
                if peak_zhvi > 0:
                    peak_to_curr_pct = ((curr_zhvi - peak_zhvi) / peak_zhvi) * 100.0

            for mo, val in zhvi_ts.items():
                if mo >= "2010-01":
                    dfw_zhvi_by_m.setdefault(mo, []).append(val)
                if mo >= "2017-01" and i_gid:
                    isd_zhvi_by_m.setdefault(i_gid, {}).setdefault(mo, []).append(val)

        # --- Zillow ZORI & Closed Sales ---
        zori_months = sorted(zori_ts.keys())
        curr_zori = zori_ts[zori_months[-1]] if zori_months else None
        zori_yoy_pct = None
        if zori_months:
            zm_last = zori_months[-1]
            y, m = int(zm_last[:4]), int(zm_last[5:7])
            m_1y = f"{y - 1:04d}-{m:02d}"
            if m_1y in zori_ts and zori_ts[m_1y] > 0:
                zori_yoy_pct = ((curr_zori - zori_ts[m_1y]) / zori_ts[m_1y]) * 100.0

        sale_months = sorted(sale_ts.keys())
        curr_sale_price = sale_ts[sale_months[-1]] if sale_months else None
        stl_months = sorted(stl_ts.keys())
        curr_stl = stl_ts[stl_months[-1]] * 100.0 if stl_months else None  # e.g. 98.4%
        above_months = sorted(above_ts.keys())
        curr_above = above_ts[above_months[-1]] * 100.0 if above_months else None
        zcut_months = sorted(zcut_ts.keys())
        curr_zcut = zcut_ts[zcut_months[-1]] * 100.0 if zcut_months else None

        # --- Realtor.com metrics & Inventory vs 2019 ---
        rdc_months = sorted(rdc_ts.keys())
        curr_rdc = rdc_ts[rdc_months[-1]] if rdc_months else {}
        curr_rdc_m = rdc_months[-1] if rdc_months else None
        active_inv = curr_rdc.get("active_listings")
        inv_yoy_pct = None
        inv_vs_2019_pct = None
        inv_2019_base = None

        if curr_rdc_m:
            y, m = int(curr_rdc_m[:4]), int(curr_rdc_m[5:7])
            m_1y = f"{y - 1:04d}-{m:02d}"
            if active_inv is not None and m_1y in rdc_ts:
                prev_inv = rdc_ts[m_1y].get("active_listings")
                if prev_inv and prev_inv > 0:
                    inv_yoy_pct = ((active_inv - prev_inv) / prev_inv) * 100.0

            # Seasonality-matched same-month 2019 baseline (fallback: 2019 average)
            m_2019 = f"2019-{m:02d}"
            if m_2019 in rdc_ts and rdc_ts[m_2019].get("active_listings"):
                inv_2019_base = rdc_ts[m_2019]["active_listings"]
            else:
                vals_2019 = [
                    r["active_listings"]
                    for mo, r in rdc_ts.items()
                    if mo.startswith("2019-") and r.get("active_listings")
                ]
                if vals_2019:
                    inv_2019_base = sum(vals_2019) / len(vals_2019)

            if active_inv is not None and inv_2019_base and inv_2019_base > 0:
                inv_vs_2019_pct = ((active_inv - inv_2019_base) / inv_2019_base) * 100.0

            for mo, r in rdc_ts.items():
                if r.get("active_listings") is not None:
                    dfw_inv_by_m[mo] = dfw_inv_by_m.get(mo, 0.0) + r["active_listings"]
                if r.get("dom") is not None:
                    dfw_dom_by_m.setdefault(mo, []).append(r["dom"])
                if r.get("price_cut_share") is not None:
                    dfw_cut_by_m.setdefault(mo, []).append(r["price_cut_share"] * 100.0)
                if r.get("list_price") is not None:
                    dfw_list_by_m.setdefault(mo, []).append(r["list_price"])

        rdc_cut_pct = (
            curr_rdc["price_cut_share"] * 100.0
            if curr_rdc.get("price_cut_share") is not None
            else None
        )
        # Prefer Realtor.com price-cut share, fallback to Zillow price-cut share
        price_cut_pct = rdc_cut_pct if rdc_cut_pct is not None else curr_zcut
        pending_ratio_pct = (
            curr_rdc["pending_ratio"] * 100.0
            if curr_rdc.get("pending_ratio") is not None
            else None
        )

        # --- Census ACS 2024 metrics ---
        med_income = census.get("income", {}).get(z)
        pop_2024 = census.get("population", {}).get(z)
        pop_2020 = geo.get("pop_2020")
        pop_growth_pct = None
        if pop_2024 is not None and pop_2020 and pop_2020 >= 100:
            pop_growth_pct = ((pop_2024 - pop_2020) / pop_2020) * 100.0

        census_rent = census.get("rent", {}).get(z)
        vac_info = census.get("vacancy", {}).get(z, {})
        ten_info = census.get("tenure", {}).get(z, {})
        agg_tax = census.get("agg_tax", {}).get(z)
        agg_val = census.get("agg_val", {}).get(z)
        census_eff_tax_pct = (
            round((agg_tax / agg_val) * 100.0, 2)
            if agg_tax and agg_val and agg_val > 0
            else None
        )

        # --- Transparent Derived Fundamentals ---
        # Base home price for ratios: prefer ZHVI, fallback to Realtor median list price
        ref_price = curr_zhvi if curr_zhvi is not None else curr_rdc.get("list_price")
        price_to_income = (
            ref_price / med_income
            if ref_price is not None and med_income and med_income > 0
            else None
        )

        # Gross Rent Yield: prefer Zillow ZORI, fallback to Census ACS Median Gross Rent
        if curr_zori is not None:
            eff_rent = curr_zori
            rent_source = "Zillow ZORI"
        elif census_rent is not None:
            eff_rent = census_rent
            rent_source = f"Census ACS {CENSUS_YEAR}"
        else:
            eff_rent = None
            rent_source = None

        gross_rent_yield_pct = (
            ((eff_rent * 12.0) / ref_price) * 100.0
            if eff_rent is not None and ref_price and ref_price > 0
            else None
        )

        est_monthly_pi = calc_monthly_pi(ref_price, rate_30y) if ref_price is not None else None
        est_tax_mo_hs, est_tax_mo_no_hs, est_tax_rate_hs, est_tax_rate_nom = calc_property_tax(
            ref_price, state, county, census_eff_tax_pct
        )
        est_monthly_pit = (
            (est_monthly_pi + est_tax_mo_hs)
            if est_monthly_pi is not None and est_tax_mo_hs is not None
            else est_monthly_pi
        )
        est_monthly_pit_no_hs = (
            (est_monthly_pi + est_tax_mo_no_hs)
            if est_monthly_pi is not None and est_tax_mo_no_hs is not None
            else est_monthly_pi
        )
        payment_to_income_pct = (
            (est_monthly_pit / (med_income / 12.0)) * 100.0
            if est_monthly_pit is not None and med_income and med_income > 0
            else None
        )
        payment_to_income_no_hs_pct = (
            (est_monthly_pit_no_hs / (med_income / 12.0)) * 100.0
            if est_monthly_pit_no_hs is not None and med_income and med_income > 0
            else None
        )

        corridor = classify_corridor(z, county, state, city, geo["lat"], geo["dist_mi"])

        summary_zips[z] = {
            "zip": z,
            "city": city or f"ZIP {z}",
            "county": county,
            "county_fips": c_fips,
            "isd_geoid": i_gid,
            "isd_name": i_rec.get("short_name") or "",
            "corridor": corridor,
            "state": state,
            "metro": metro,
            "lat": geo["lat"],
            "lon": geo["lon"],
            "dist_mi": geo["dist_mi"],
            "zip_unemp_rate_pct": census.get("unemp", {}).get(z),
            "county_sf_permits_ytd": c_rec.get("sf_permits_ytd"),
            "county_permits_per_1k": c_rec.get("permits_per_1k_pop"),
            "county_unemp_rate_pct": c_rec.get("unemp_rate_pct"),
            "county_unemp_yoy_pp": c_rec.get("unemp_yoy_pp"),
            # Prices & Values
            "zhvi": round_opt(curr_zhvi, 0),
            "zhvi_month": curr_zhvi_m,
            "zhvi_yoy_pct": round_opt(zhvi_yoy_pct, 2),
            "zhvi_5y_pct": round_opt(zhvi_5y_pct, 1),
            "peak_zhvi": round_opt(peak_zhvi, 0),
            "peak_month": peak_month,
            "peak_to_current_pct": round_opt(peak_to_curr_pct, 2),
            "zhvf_12m_pct": round_opt(zhvf_rec.get("forecast_12m_pct"), 2),
            "median_list_price": round_opt(curr_rdc.get("list_price"), 0),
            "list_ppsf": round_opt(curr_rdc.get("list_ppsf"), 0),
            "median_sqft": round_opt(curr_rdc.get("median_sqft"), 0),
            "median_sale_price": round_opt(curr_sale_price, 0),
            "sale_to_list_pct": round_opt(curr_stl, 2),
            "pct_sold_above_list": round_opt(curr_above, 1),
            # Supply & Velocity
            "active_listings": round_opt(active_inv, 0),
            "inv_yoy_pct": round_opt(inv_yoy_pct, 1),
            "inv_vs_2019_pct": round_opt(inv_vs_2019_pct, 1),
            "inv_2019_base": round_opt(inv_2019_base, 0),
            "median_dom": round_opt(curr_rdc.get("dom"), 0),
            "price_cut_pct": round_opt(price_cut_pct, 1),
            "price_cut_count": round_opt(curr_rdc.get("price_cut_count"), 0),
            "new_listings": round_opt(curr_rdc.get("new_listings"), 0),
            "pending_listings": round_opt(curr_rdc.get("pending_listings"), 0),
            "pending_ratio_pct": round_opt(pending_ratio_pct, 1),
            # Rent & Yield
            "monthly_rent": round_opt(eff_rent, 0),
            "rent_source": rent_source,
            "zori": round_opt(curr_zori, 0),
            "zori_yoy_pct": round_opt(zori_yoy_pct, 2),
            "census_rent": round_opt(census_rent, 0),
            "gross_rent_yield_pct": round_opt(gross_rent_yield_pct, 2),
            # Demographics & Affordability
            "median_income": round_opt(med_income, 0),
            "price_to_income": round_opt(price_to_income, 2),
            "est_monthly_pi": round_opt(est_monthly_pi, 0),
            "est_monthly_tax": est_tax_mo_hs,
            "est_monthly_tax_no_hs": est_tax_mo_no_hs,
            "est_eff_tax_rate_pct": est_tax_rate_hs,
            "est_nom_tax_rate_pct": est_tax_rate_nom,
            "census_eff_tax_rate_pct": census_eff_tax_pct,
            "est_monthly_pit": round_opt(est_monthly_pit, 0),
            "est_monthly_pit_no_hs": round_opt(est_monthly_pit_no_hs, 0),
            "payment_to_income_pct": round_opt(payment_to_income_pct, 1),
            "payment_to_income_no_hs_pct": round_opt(payment_to_income_no_hs_pct, 1),
            "population": round_opt(pop_2024 if pop_2024 is not None else pop_2020, 0),
            "pop_2020": pop_2020,
            "pop_growth_pct": round_opt(pop_growth_pct, 1),
            "vacancy_rate_pct": vac_info.get("vacancy_rate_pct"),
            "owner_occ_pct": ten_info.get("owner_occ_pct"),
            "renter_occ_pct": ten_info.get("renter_occ_pct"),
            "housing_units": round_opt(vac_info.get("housing_units"), 0),
        }

        # Write compact per-ZIP time-series file for instant drill-down
        zip_history = {
            "zip": z,
            "zhvi": [[m, round(v)] for m, v in sorted(zhvi_ts.items())],
            "zori": [[m, round(v)] for m, v in sorted(zori_ts.items())],
            "sale_price": [[m, round(v)] for m, v in sorted(sale_ts.items())],
            "sale_to_list": [[m, round(v * 100.0, 2)] for m, v in sorted(stl_ts.items())],
            "pct_above_list": [[m, round(v * 100.0, 1)] for m, v in sorted(above_ts.items())],
            "realtor": [
                [
                    m,
                    round_opt(r.get("active_listings"), 0),
                    round_opt(r.get("list_price"), 0),
                    round_opt(r.get("dom"), 0),
                    round_opt(r["price_cut_share"] * 100.0, 1) if r.get("price_cut_share") is not None else None,
                    round_opt(r.get("new_listings"), 0),
                    round_opt(r.get("list_ppsf"), 0),
                    round_opt(r["pending_ratio"] * 100.0, 1) if r.get("pending_ratio") is not None else None,
                ]
                for m, r in sorted(rdc_ts.items())
            ],
        }
        with open(ZIPS_DIR / f"{z}.json", "w", encoding="utf-8") as f:
            json.dump(zip_history, f, separators=(",", ":"))

        # Populate compact Time-Machine monthly arrays (2017-01 -> latest)
        arr_zhvi = [None] * n_months
        arr_yoy = [None] * n_months
        arr_inv = [None] * n_months
        arr_inv19 = [None] * n_months
        arr_dom = [None] * n_months
        arr_cuts = [None] * n_months

        # 2019 monthly inventory lookup for seasonality-matched inv19
        inv_2019_by_cal = {}
        vals_19 = []
        for mo, r in rdc_ts.items():
            if mo.startswith("2019-") and r.get("active_listings"):
                inv_2019_by_cal[mo[5:7]] = r["active_listings"]
                vals_19.append(r["active_listings"])
        avg_19 = (sum(vals_19) / len(vals_19)) if vals_19 else None

        for mo, val in zhvi_ts.items():
            idx = m_to_idx.get(mo)
            if idx is not None:
                arr_zhvi[idx] = round(val)
                y_m, m_m = int(mo[:4]), int(mo[5:7])
                prev_mo = f"{y_m - 1:04d}-{m_m:02d}"
                if prev_mo in zhvi_ts and zhvi_ts[prev_mo] > 0:
                    arr_yoy[idx] = round(((val - zhvi_ts[prev_mo]) / zhvi_ts[prev_mo]) * 100.0, 1)

        for mo, r in rdc_ts.items():
            idx = m_to_idx.get(mo)
            if idx is not None:
                al = r.get("active_listings")
                if al is not None:
                    arr_inv[idx] = round(al)
                    b19 = inv_2019_by_cal.get(mo[5:7]) or avg_19
                    if b19 and b19 > 0:
                        arr_inv19[idx] = round(((al - b19) / b19) * 100.0, 1)
                if r.get("dom") is not None:
                    arr_dom[idx] = round(r["dom"])
                if r.get("price_cut_share") is not None:
                    arr_cuts[idx] = round(r["price_cut_share"] * 100.0, 1)

        timeline_zips[z] = {
            "zhvi": arr_zhvi,
            "zhvi_yoy": arr_yoy,
            "inv": arr_inv,
            "inv19": arr_inv19,
            "dom": arr_dom,
            "cuts": arr_cuts,
        }

    # Build aggregated School District (ISD) summaries
    isds_summary = {}
    for gid, im in sorted(isd_meta.items()):
        izips = [d for d in summary_zips.values() if d.get("isd_geoid") == gid]
        if not izips:
            continue
        def imed(field):
            vs = [d[field] for d in izips if d.get(field) is not None]
            return round(statistics.median(vs), 2) if vs else None
        tot_inv = sum(d["active_listings"] for d in izips if d.get("active_listings") is not None)
        tot_19 = sum(d["inv_2019_base"] for d in izips if d.get("inv_2019_base") is not None and d.get("active_listings") is not None)
        isd_inv19 = round(((tot_inv - tot_19) / tot_19) * 100.0, 1) if tot_19 > 0 else None
        tot_pop = sum(d["population"] for d in izips if d.get("population") is not None)
        zhvi_hist = [
            [m, round(statistics.median(vs))]
            for m, vs in sorted(isd_zhvi_by_m.get(gid, {}).items())
            if vs
        ]
        isds_summary[gid] = {
            "geoid": gid,
            "name": im["name"],
            "short_name": im["short_name"],
            "state": im["state"],
            "lat": im["lat"],
            "lon": im["lon"],
            "zip_count": len(izips),
            "zips": sorted(d["zip"] for d in izips),
            "zhvi": round_opt(imed("zhvi"), 0),
            "peak_to_current_pct": imed("peak_to_current_pct"),
            "zhvi_yoy_pct": imed("zhvi_yoy_pct"),
            "active_listings": round(tot_inv),
            "inv_vs_2019_pct": isd_inv19,
            "median_dom": round_opt(imed("median_dom"), 0),
            "price_cut_pct": imed("price_cut_pct"),
            "median_income": round_opt(imed("median_income"), 0),
            "monthly_rent": round_opt(imed("monthly_rent"), 0),
            "est_monthly_tax": round_opt(imed("est_monthly_tax"), 0),
            "est_monthly_tax_no_hs": round_opt(imed("est_monthly_tax_no_hs"), 0),
            "est_eff_tax_rate_pct": imed("est_eff_tax_rate_pct"),
            "est_nom_tax_rate_pct": imed("est_nom_tax_rate_pct"),
            "price_to_income": imed("price_to_income"),
            "gross_rent_yield_pct": imed("gross_rent_yield_pct"),
            "population": round(tot_pop),
            "zhvi_history": zhvi_hist,
        }

    # Compute DFW 100-mile aggregate benchmarks
    def med_of(field):
        vals = [d[field] for d in summary_zips.values() if d.get(field) is not None]
        return round(statistics.median(vals), 2) if vals else None

    total_active = sum(d["active_listings"] for d in summary_zips.values() if d.get("active_listings") is not None)
    total_2019 = sum(d["inv_2019_base"] for d in summary_zips.values() if d.get("inv_2019_base") is not None and d.get("active_listings") is not None)
    dfw_inv_vs_2019 = round(((total_active - total_2019) / total_2019) * 100.0, 1) if total_2019 > 0 else None
    total_pop = sum(d["population"] for d in summary_zips.values() if d.get("population") is not None)

    dfw_history = {
        "zhvi_median": [[m, round(statistics.median(vs))] for m, vs in sorted(dfw_zhvi_by_m.items()) if len(vs) >= 50],
        "active_listings_total": [[m, round(v)] for m, v in sorted(dfw_inv_by_m.items()) if m >= "2016-07"],
        "dom_median": [[m, round(statistics.median(vs), 1)] for m, vs in sorted(dfw_dom_by_m.items()) if len(vs) >= 50],
        "price_cut_median": [[m, round(statistics.median(vs), 1)] for m, vs in sorted(dfw_cut_by_m.items()) if len(vs) >= 50],
    }

    summary_payload = {
        "meta": {
            "generated_at": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
            "center": {"name": "Downtown Dallas, TX", "lat": DALLAS_LAT, "lon": DALLAS_LON},
            "radius_miles": RADIUS_MILES,
            "zip_count": len(summary_zips),
            "mortgage_30y_rate": mortgage["latest_rate"],
            "mortgage_30y_date": mortgage["latest_date"],
            "sources": {
                "zillow_zhvi_latest": zillow_latest.get("zhvi"),
                "zillow_zori_latest": zillow_latest.get("zori"),
                "zillow_sale_latest": zillow_latest.get("sale_price"),
                "realtor_latest": realtor_latest,
                "census_acs_year": CENSUS_YEAR,
                "census_permits_ytd": permits_meta.get("ytd_label"),
                "bls_unemp_latest": bls_latest,
            },
        },
        "benchmarks": {
            "median_zhvi": round_opt(med_of("zhvi"), 0),
            "median_zhvi_yoy_pct": med_of("zhvi_yoy_pct"),
            "median_peak_to_current_pct": med_of("peak_to_current_pct"),
            "total_active_listings": round(total_active),
            "inv_vs_2019_pct": dfw_inv_vs_2019,
            "median_dom": round_opt(med_of("median_dom"), 0),
            "median_price_cut_pct": med_of("price_cut_pct"),
            "median_price_to_income": med_of("price_to_income"),
            "median_gross_rent_yield_pct": med_of("gross_rent_yield_pct"),
            "median_payment_to_income_pct": med_of("payment_to_income_pct"),
            "median_monthly_pit": round_opt(med_of("est_monthly_pit"), 0),
            "median_eff_tax_rate_pct": med_of("est_eff_tax_rate_pct"),
            "total_sf_permits_ytd": sum(c["sf_permits_ytd"] for c in counties_summary.values() if c.get("sf_permits_ytd")),
            "total_mf_permits_ytd": sum(c["mf_permits_ytd"] for c in counties_summary.values() if c.get("mf_permits_ytd")),
            "median_county_unemp_pct": round(statistics.median([c["unemp_rate_pct"] for c in counties_summary.values() if c.get("unemp_rate_pct") is not None]), 1) if any(c.get("unemp_rate_pct") is not None for c in counties_summary.values()) else None,
            "total_population": round(total_pop),
        },
        "dfw_history": dfw_history,
        "counties": counties_summary,
        "isds": isds_summary,
        "zips": summary_zips,
    }

    tmp_summary = SUMMARY_PATH.with_suffix(".json.tmp")
    with open(tmp_summary, "w", encoding="utf-8") as f:
        json.dump(summary_payload, f, separators=(",", ":"))
    tmp_summary.replace(SUMMARY_PATH)

    tmp_tl = TIMELINE_PATH.with_suffix(".json.tmp")
    with open(tmp_tl, "w", encoding="utf-8") as f:
        json.dump({"months": all_recent_months, "zips": timeline_zips}, f, separators=(",", ":"))
    tmp_tl.replace(TIMELINE_PATH)

    log(
        f"Wrote {SUMMARY_PATH.name} ({SUMMARY_PATH.stat().st_size / 1e3:.0f} KB), "
        f"{TIMELINE_PATH.name} ({TIMELINE_PATH.stat().st_size / 1e3:.0f} KB), "
        f"{len(isds_summary)} ISDs, and {len(summary_zips)} ZIP history files."
    )


def main():
    parser = argparse.ArgumentParser(description="Refresh DFW 100-mile housing dashboard datasets.")
    parser.add_argument("--refresh-geo", action="store_true", help="Re-download ZCTA boundaries from Census TIGERweb.")
    args = parser.parse_args()

    t_start = time.time()
    zctas = load_or_fetch_zctas(force_refresh=args.refresh_geo)
    county_meta, zip_to_county = load_or_fetch_counties(zctas, force_refresh=args.refresh_geo)
    isd_meta, zip_to_isd = load_or_fetch_isds(zctas, force_refresh=args.refresh_geo)
    target_zips = set(zctas.keys())
    target_fips = set(county_meta.keys())

    mortgage = fetch_mortgage_rates()
    permits, permits_meta = fetch_county_permits(target_fips)
    bls_unemp, bls_latest = fetch_bls_county_unemployment(target_fips)
    zillow_data, zillow_meta, zillow_latest = fetch_all_zillow(target_zips)
    realtor_by_zip, realtor_names, realtor_latest = fetch_realtor(target_zips)
    census = fetch_census(target_zips)

    build_outputs(
        zctas, county_meta, zip_to_county,
        isd_meta, zip_to_isd,
        permits, permits_meta, bls_unemp, bls_latest,
        zillow_data, zillow_meta, zillow_latest,
        realtor_by_zip, realtor_names, realtor_latest,
        census, mortgage
    )
    log(f"All done in {time.time() - t_start:.1f}s!")


if __name__ == "__main__":
    main()
