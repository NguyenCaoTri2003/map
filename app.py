from flask import Flask, jsonify, send_from_directory, request
from flask_cors import CORS
from typing import List, Dict, Any
from supabase_client import supabase

app = Flask(__name__)
CORS(app)

# Constants
DEFAULT_LIMIT = 1000
MAX_LIMIT = 1000


class EstateDataProcessor:
    """Xử lý dữ liệu bất động sản từ Supabase (view property_full)"""

    def __init__(self):
        self.raw_data: List[Dict[str, Any]] = []
        self.processed_data: List[Dict[str, Any]] = []

    def load_data(self) -> List[Dict[str, Any]]:
        """Load dữ liệu từ Supabase view property_full"""
        try:
            response = (
                supabase
                .from_("property_full")
                .select(
                    """
                    id, code, description, transaction_type, property_type, transaction_status,
                    price, price_unit, price_value, real_price,
                    property_title, addnew_address, addold_address,
                    addnew_province_id(id, name),
                    addnew_ward_id(id, name),
                    addold_province_id(id, name),
                    addold_district_id(id, name),
                    addold_ward_id(id, name),
                    floors, actual_land_area, bed_rooms, toilets,
                    updated_at, created_at,
                    updated_by(name)
                    """
                )
                .eq("transaction_status", "AVAILABLE")  
                .order("created_at", desc=True)
                .execute()
            )
            self.raw_data = response.data or []
            return self.raw_data
        except Exception as e:
            print("Error loading data:", e)
            return []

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
        """Lọc và transform dữ liệu sang format cần thiết"""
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
                label = item.get("property_title", "") or item.get("addnew_address", "")
                address = item.get("addnew_address", "") or item.get("addold_address", "")
                price_raw = float(item.get("price", 0) or 0)
                price_value = float(item.get("price_value", 0) or 0)
                real_price = float(item.get("real_price") or 0) or price_raw * price_value
                image_url = images_map.get(item.get("id"))

                # tính price_display như cũ
                price_display = ""
                if price_value == 1_000_000_000: 
                    price_display = f"{int(price_raw)} tỷ"
                elif price_value == 1_000_000:    
                    price_display = f"{int(price_raw)} triệu"
                elif price_value == 1_000:      
                    price_display = f"{int(price_raw)} nghìn"
                else:
                    price_display = f"{real_price:,.0f} đ" 

                if not self._apply_filters(item, real_price, **filters):
                    continue

                filtered_data.append({
                    "id": estate_id,
                    "label": label,
                    "address": address,
                    "price": price_display,
                    "price_value": price_value,
                    "real_price": real_price,
                    "area": str(item.get("actual_land_area", "") or ""),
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

    def _apply_filters(self, item: dict, real_price: float, **filters) -> bool:
        # Lọc giá
        if "min_price" in filters and filters["min_price"]:
            min_price = float(filters["min_price"])
            if real_price < min_price:
                return False

        if "max_price" in filters and filters["max_price"]:
            max_price = float(filters["max_price"])
            if real_price > max_price:
                return False

        # Lọc theo tỉnh
        if "province_id" in filters:
            province_new = item.get("addnew_province_id", {}).get("id")
            province_old = item.get("addold_province_id", {}).get("id")
            if filters["province_id"] not in [province_new, province_old]:
                return False

        # Lọc theo phường
        if "ward_id" in filters:
            ward_new = item.get("addnew_ward_id", {}).get("id")
            ward_old = item.get("addold_ward_id", {}).get("id")
            if filters["ward_id"] not in [ward_new, ward_old]:
                return False

        # Lọc theo tên đường
        if "street" in filters and filters["street"]:
            street_filter = filters["street"].strip().lower()
            address = (item.get("addnew_address", "") or item.get("addold_address", "")).lower()
            if street_filter not in address:
                return False

        return True

    def get_stats(self) -> Dict[str, Any]:
        """Thống kê dữ liệu"""
        if not self.raw_data:
            self.load_data()

        total_records = len(self.raw_data) if self.raw_data else 0
        processed_records = len(self.processed_data) if self.processed_data else 0

        return {
            "total_raw_records": total_records,
            "processed_records": processed_records,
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


# Initialize processor
processor = EstateDataProcessor()

@app.route("/api/locations")
def api_locations():
    try:
        return jsonify({
            "success": True,
            "locations": processor.get_locations(),
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/")
def index():
    """Serve HTML file"""
    return send_from_directory(".", "map.html")


@app.route("/<path:filename>")
def serve_static(filename):
    """Serve static files (JS, CSS)"""
    return send_from_directory(".", filename)


@app.route("/api/estates")
def get_estates():
    try:
        limit_param = request.args.get("limit")
        limit = None
        if limit_param:
            try:
                limit_int = int(limit_param)
                if limit_int > 0:
                    limit = limit_int  
            except ValueError:
                limit = None  

        filters = {}
        if request.args.get("min_price"):
            filters["min_price"] = float(request.args.get("min_price"))
        if request.args.get("max_price"):
            filters["max_price"] = float(request.args.get("max_price"))
        if request.args.get("province_id"):
            filters["province_id"] = int(request.args.get("province_id"))
        if request.args.get("ward_id"):
            filters["ward_id"] = int(request.args.get("ward_id"))
        if request.args.get("street"):
            filters["street"] = request.args.get("street")

        estates = processor.filter_and_transform(limit=limit, **filters)

        return jsonify({
            "success": True,
            "data": estates,
            "count": len(estates),
            "limit": limit,
            "filters": filters,
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e), "data": []}), 500


@app.route("/api/estates/stats")
def get_stats():
    try:
        stats = processor.get_stats()
        return jsonify({"success": True, "stats": stats})
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/api/estates/all")
def get_all_estates():
    try:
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
        # lấy danh sách tỉnh + xã
        locations = processor.get_locations()

        # tính price_range từ dữ liệu BĐS
        if not processor.raw_data:
            processor.load_data()
        price_range = {"min": float("inf"), "max": 0}
        for item in processor.raw_data:
            real_price = float(item.get("real_price", 0) or 0)
            if real_price > 0:
                price_range["min"] = min(price_range["min"], real_price)
                price_range["max"] = max(price_range["max"], real_price)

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
