// Application configuration
const CONFIG = {
    // Map configuration
    map: {
        // Default view: Ho Chi Minh City coordinates
        defaultCenter: [10.8231, 106.6297],
        defaultZoom: 11,
        markerZoom: 15,
        tileLayer: {
            url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        }
    },
    
    // Geocoding API configuration
    geocoding: {
        baseUrl: 'https://nominatim.openstreetmap.org/search',
        userAgent: 'VietnamMapMarkers/1.0',
        requestDelay: 1000, // milliseconds between requests
        params: {
            format: 'json',
            limit: 1,
            addressdetails: 1
        }
    },
    
    // UI configuration
    ui: {
        messages: {
            noAddress: 'Vui lòng nhập địa chỉ!',
            searching: 'Đang tìm kiếm địa chỉ...',
            notFound: 'Không tìm thấy địa chỉ. Vui lòng thử lại với địa chỉ khác.',
            error: 'Có lỗi xảy ra. Vui lòng thử lại.',
            confirmDeleteAll: 'Bạn có chắc chắn muốn xóa tất cả markers?',
            markerAdded: 'Đã thêm marker thành công'
        },
        defaultMarkerLabel: 'Marker'
    },
    
    examples: [
    ]
};