# 🚀 Backend Setup Guide

## 📋 Yêu cầu hệ thống
- Python 3.8+
- Virtual environment (khuyến nghị)

## 🛠️ Cài đặt

### 1. Cài đặt dependencies
```bash
# Cài đặt các package cần thiết
pip install -r requirements.txt
```

### 2. Kiểm tra dữ liệu
Đảm bảo file `data/selenium_estate_data_20250826_110338.json` tồn tại.

### 3. Chạy server
```bash
python app.py
```

Server sẽ chạy tại: `http://localhost:5000`

## 🔗 API Endpoints

### 1. **GET /api/estates**
Lấy dữ liệu bất động sản với filtering
```
GET /api/estates?limit=100&min_price=5&max_price=15&district=Q.%201
```

**Query Parameters:**
- `limit`: Số lượng records (default: 100)
- `min_price`: Giá tối thiểu (tỉ)
- `max_price`: Giá tối đa (tỉ)
- `district`: Lọc theo quận (VD: "Q. 1")
- `ward`: Lọc theo phường (VD: "P.1")
- `street`: Lọc theo đường (VD: "Nguyễn Huệ")

**Response:**
```json
{
    "success": true,
    "data": [
        {
            "id": "74009",
            "label": "240/7 Nguyễn Văn Luông",
            "address": "240/7 Nguyễn Văn Luông, P.11, Q. 6, TP. Hồ Chí Minh",
            "price": "5.5 tỉ",
            "area": "4.39 x 9m",
            "district": "Q. 6",
            "ward": "P.11",
            "street": "Nguyễn Văn Luông"
        }
    ],
    "count": 85,
    "limit": 100,
    "filters": {"min_price": 5, "max_price": 15, "district": "Q. 1"}
}
```

### 2. **GET /api/estates/filters**
Lấy danh sách options để lọc
```json
{
    "success": true,
    "filters": {
        "districts": ["Q. 1", "Q. 2", "Q. 3", "..."],
        "wards": ["P.1", "P.2", "P.3", "..."],
        "streets": ["Nguyễn Huệ", "Lê Lợi", "..."],
        "price_range": {
            "min": 0.5,
            "max": 150
        }
    }
}
```

### 2. **GET /api/estates/stats**
Lấy thống kê dữ liệu
```json
{
    "success": true,
    "stats": {
        "total_raw_records": 27641,
        "processed_records": 25000,
        "file_path": "data/selenium_estate_data_20250826_110338.json",
        "file_exists": true
    }
}
```

### 3. **GET /api/estates/all**
Lấy tất cả dữ liệu (⚠️ cẩn thận với file lớn)

## 💻 Sử dụng với Frontend

### Từ DevTools Console:

```javascript
// Tải 100 bất động sản đầu tiên
app.loadEstatesFromBackend()

// Tải với số lượng cụ thể
app.loadEstatesFromBackend({limit: 200})

// Lọc theo giá (5-15 tỉ)
app.loadEstatesByPrice(5, 15, 100)

// Lọc theo quận
app.loadEstatesByDistrict("Q. 1", 50)

// Lọc theo đường
app.loadEstatesByStreet("Nguyễn Huệ", 30)

// Lọc kết hợp
app.loadEstatesFromBackend({
    limit: 100,
    minPrice: 3,
    maxPrice: 10, 
    district: "Q. 3",
    street: "Lê Lai"
})

// Xem các options để lọc
app.getFilterOptions()

// Xem thống kê
app.getBackendStats()
```

## 🏗️ Kiến trúc hệ thống

```
┌─────────────────┐    HTTP API    ┌─────────────────┐
│   Frontend      │ ──────────────→ │   Backend       │
│   (JavaScript)  │                 │   (Python)      │
│   - Leaflet Map │ ←────────────── │   - Flask API   │
│   - UI/UX       │    JSON Data    │   - Data Filter │
└─────────────────┘                 └─────────────────┘
                                            │
                                            ▼
                                    ┌─────────────────┐
                                    │   JSON File     │
                                    │   (27k records) │
                                    └─────────────────┘
```

## 🔧 Troubleshooting

### Lỗi CORS
- Đã cài `flask-cors` để xử lý
- Frontend có thể gọi API từ `localhost:5000`

### File không tìm thấy
- Kiểm tra đường dẫn: `data/selenium_estate_data_20250826_110338.json`
- Đảm bảo file tồn tại và có quyền đọc

### Server không khởi động
- Kiểm tra port 5000 có bị chiếm không
- Chạy `python --version` để kiểm tra Python

## 📊 Performance Notes

- **Limit mặc định**: 100 records để tránh quá tải
- **Rate limiting**: Chưa implement, có thể thêm sau
- **Caching**: Chưa có, data được xử lý mỗi lần request
- **Memory**: Load toàn bộ JSON vào memory (27k records ~50MB)

## 🎯 Các tính năng có thể mở rộng

1. **Pagination**: Phân trang cho dữ liệu lớn
2. **Filtering**: Lọc theo giá, diện tích, địa chỉ
3. **Search**: Tìm kiếm full-text
4. **Caching**: Redis hoặc in-memory cache
5. **Database**: Migrate từ JSON sang PostgreSQL/MongoDB
6. **Authentication**: JWT tokens cho bảo mật
