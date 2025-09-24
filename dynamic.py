# API này dùng để thay thế API cũ, cung cấp dữ liệu động từ Supabase

from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from typing import List, Dict, Any
from supabase_client import supabase
from config import PROJECT_CONFIG

app = Flask(__name__)
CORS(app)

# Constants
DEFAULT_LIMIT = 1000
MAX_LIMIT = 1000

class GenericDataProcessor:
    def __init__(self, config: dict):
        self.config = config
        self.raw_data = []
        self.processed_data = []

    def load_data(self):
        query = supabase.from_(self.config["table"]).select(",".join(self.config["fields"]))
        if "status_field" in self.config:
            query = query.eq(self.config["status_field"], self.config["status_value"])
        query = query.order("created_at", desc=True)
        res = query.execute()
        self.raw_data = res.data or []
        return self.raw_data

    def apply_filters(self, item, **filters):
        real_price = float(item.get("real_price") or 0)
        price_value = float(item.get("price_value") or 0)
        price_raw = float(item.get("price") or 0)
        if real_price == 0:
            real_price = price_raw * price_value

        for key, value in filters.items():
            if not value:
                continue

            if key in ["min_price", "max_price"]:
                if key == "min_price" and real_price < value:
                    return False
                if key == "max_price" and real_price > value:
                    return False

            elif key in self.config.get("filters", {}):
                field = self.config["filters"][key]
                if isinstance(field, tuple):
                    matched = False
                    for f in field:
                        val = item.get(f)
                        if isinstance(val, dict):
                            if str(val.get("id")) == str(value):
                                matched = True
                                break
                        else:
                            if str(value).lower() in str(val).lower():
                                matched = True
                                break
                    if not matched:
                        return False
                else: 
                    val = item.get(field)
                    if isinstance(val, dict):
                        if str(val.get("id")) != str(value):
                            return False
                    else:
                        if str(value).lower() not in str(val).lower():
                            return False

            elif key == "street":
                street_filter = value.strip().lower()
                address = (item.get("addnew_address") or item.get("addold_address") or "").lower()
                if street_filter not in address:
                    return False

        return True
    
    def get_first_images_bulk(self, property_ids: list[int]) -> dict[int, str]:
        if not property_ids:
            return {}

        try:
            res = supabase.rpc("get_first_images", {"ids": property_ids}).execute()
            files = res.data or []
            first_images = {}
            for f in files:
                pid = f["property_id"]
                if pid not in first_images:
                    first_images[pid] = f["file_path"]
            return first_images
        except Exception as e:
            print("Error fetching images in bulk:", e)
            return {}


    def filter_and_transform(self, limit: int = None, **filters) -> List[Dict[str, Any]]:
        """Lọc và transform dữ liệu giống API cũ"""
        if not self.raw_data:
            self.load_data()

        if not self.raw_data:
            return []

        filtered_data = []
        count = 0
        property_ids = [item["id"] for item in self.raw_data]
        images_map = self.get_first_images_bulk(property_ids)

        for item in self.raw_data:
            if limit and count >= limit:
                break
            try:
                estate_id = str(item.get("id", ""))
                label = item.get("property_title") or item.get("addnew_address", "")
                address = item.get("addnew_address", "") or item.get("addold_address", "")
                price_raw = float(item.get("price", 0) or 0)
                price_value = float(item.get("price_value", 0) or 0)
                real_price = float(item.get("real_price") or 0) or price_raw * price_value
                image_url = images_map.get(item.get("id"))

                # price_display giống FE cũ
                if price_value == 1_000_000_000:
                    price_display = f"{int(price_raw)} tỷ"
                elif price_value == 1_000_000:
                    price_display = f"{int(price_raw)} triệu"
                elif price_value == 1_000:
                    price_display = f"{int(price_raw)} nghìn"
                else:
                    price_display = f"{real_price:,.0f} đ"

                # Apply filters
                if not self.apply_filters(item, **filters):
                    continue

                filtered_data.append({
                    "id": estate_id,
                    "label": label,
                    "address": address,
                    "price": price_display,
                    "price_value": price_value,
                    "real_price": real_price,
                    "area": str(item.get("actual_land_area", "")),
                    "floors": item.get("floors", ""),
                    "bed_rooms": item.get("bed_rooms", ""),
                    "toilets": item.get("toilets", ""),
                    "ward": item.get("addnew_ward_id", {}).get("name", "")
                            or item.get("addold_ward_id", {}).get("name", ""),
                    "image_url": image_url
                })

                count += 1
            except Exception:
                continue

        self.processed_data = filtered_data
        return filtered_data

    def get_stats(self):
        if not self.raw_data:
            self.load_data()
        return {
            "total_raw": len(self.raw_data),
            "processed": len(self.processed_data),
        }
    
    def get_locations(self) -> List[Dict[str, Any]]:
        provinces_res = (
            supabase
            .from_("bds_m_provinces")
            .select("id, name, normalized_name, code, type")
            .gte("effective_date", "2025-07-01")
            .order("display_order")
            .execute()
        )
        communes_res = (
            supabase
            .from_("bds_m_communes")
            .select("id, name, normalized_name, code, type, province_id")
            .order("display_order")
            .execute()
        )

        provinces = provinces_res.data or []
        communes = communes_res.data or []

        province_map = {p["id"]: {**p, "wards": []} for p in provinces}
        for c in communes:
            if c["province_id"] in province_map:
                province_map[c["province_id"]]["wards"].append(c)

        provinces_list = list(province_map.values())

        hcm_index = next((i for i, p in enumerate(provinces_list) if "Hồ Chí Minh" in p["name"]), None)
        if hcm_index is not None:
            hcm = provinces_list.pop(hcm_index)
            provinces_list.insert(0, hcm)

        return provinces_list

app = Flask(__name__)
CORS(app)

def get_processor(project: str) -> GenericDataProcessor:
    if project not in PROJECT_CONFIG:
        raise ValueError(f"Unknown project: {project}")
    return GenericDataProcessor(PROJECT_CONFIG[project])

@app.route("/api/<project>")
def get_project_data(project):
    try:
        processor = get_processor(project)

        limit_param = request.args.get("limit")
        limit = int(limit_param) if limit_param and limit_param.isdigit() else None

        filters = {}
        for key, value in request.args.items():
            if not value or key == "limit":
                continue

            if key.lower() in ["minprice", "min_price"]:
                filters["min_price"] = float(value)
            elif key.lower() in ["maxprice", "max_price"]:
                filters["max_price"] = float(value)
            elif key.lower() in ["provinceid", "province_id"]:
                filters["province_id"] = int(value)
            elif key.lower() in ["wardid", "ward_id"]:
                filters["ward_id"] = int(value)
            elif key.lower() == "street":
                filters["street"] = value
            else:
                filters[key] = value

        data = processor.filter_and_transform(limit=limit, **filters)

        return jsonify({
            "success": True,
            "data": data,
            "count": len(data),
            "limit": limit,
            "filters": filters,
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e), "data": []}), 500


@app.route("/api/<project>/stats")
def get_stats(project):
    try:
        processor = get_processor(project)
        stats = processor.get_stats()
        return jsonify({"success": True, "stats": stats})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/")
def index():
    return send_from_directory(".", "map.html")


@app.route("/<path:filename>")
def serve_static(filename):
    return send_from_directory(".", filename)


@app.route("/api/<project>/all")
def get_all_estates(project):
    try:
        processor = get_processor(project)
        estates = processor.filter_and_transform()
        return jsonify({
            "success": True,
            "data": estates,
            "count": len(estates),
            "warning": "This endpoint returns all data. Use /api/estates?limit=N for better performance.",
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e), "data": []}), 500

    
@app.route("/api/estates/filters")
def api_estates_filters():
    try:
        processor = get_processor("estates")  
        if not processor.raw_data:
            processor.load_data()

        # Tính price_range
        price_range = {"min": float("inf"), "max": 0}
        for item in processor.raw_data:
            real_price = float(item.get("real_price", 0) or 0)
            if real_price > 0:
                price_range["min"] = min(price_range["min"], real_price)
                price_range["max"] = max(price_range["max"], real_price)

        locations = processor.get_locations()

        return jsonify({
            "success": True,
            "filters": {
                "locations": locations,
                "price_range": {
                    "min": price_range["min"] if price_range["min"] != float("inf") else 0,
                    "max": price_range["max"],
                }
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=False, host="0.0.0.0", port=5000)
