PROJECT_CONFIG = {
    "estates": {
        "table": "property_full",
        "fields": [
            "id", "code", "description", "transaction_type", "price", 
            "price_unit", "price_value", "real_price", "property_title",
            "addnew_address", "addold_address",
            "addnew_province_id(id, name)", "addold_province_id(id, name)",
            "addnew_ward_id(id, name)", "addold_ward_id(id, name)",
            "floors", "actual_land_area", "bed_rooms", "toilets",
            "updated_at", "created_at"
        ],
        "filters": {
            "province_id": ("addnew_province_id", "addold_province_id"),
            "ward_id": ("addnew_ward_id", "addold_ward_id"),
            "street": ("addnew_address", "addold_address"),
        },
        "status_field": "transaction_status",
        "status_value": "AVAILABLE",
    },
    "products": {
        "table": "product_full",
        "fields": ["id", "name", "description", "price", "category_id", "created_at"],
        "filters": {
            "category_id": "category_id",
            "min_price": "price",
            "max_price": "price"
        }
    }
}
