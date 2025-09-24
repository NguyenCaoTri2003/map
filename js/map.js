// Map management class
class MapManager {
    constructor() {
        this.map = null;
        this.markers = [];
        this.markerCounter = 0;
        this.sidebar = {
            list: null,
            count: null,
            fitBtn: null
        };
        this.init();
    }

    /**
     * Initialize the map
     */
    init() {
        // Create map instance
        this.map = L.map('map').setView(
            CONFIG.map.defaultCenter,
            CONFIG.map.defaultZoom
        );

        // Add tile layer
        L.tileLayer(CONFIG.map.tileLayer.url, {
            attribution: CONFIG.map.tileLayer.attribution
        }).addTo(this.map);

        // Cache sidebar elements
        this.sidebar.list = document.getElementById('markerList');
        this.sidebar.count = document.getElementById('markerCount');
        this.sidebar.fitBtn = document.getElementById('fitToMarkersBtn');

        if (this.sidebar.fitBtn) {
            this.sidebar.fitBtn.addEventListener('click', () => this.fitToMarkers());
        }

        // Add event listeners
        this.setupEventListeners();
    }

    /**
     * Setup map event listeners
     */
    setupEventListeners() {
        // Map ready event - silent
        this.map.whenReady(() => {
            // Map is ready
        });
    }

    /**
     * Add a marker to the map
     */
    addMarker(lat, lng, label = 'Marker', address = null, price = null, area = null, autoPan = true, openPopup = true) {
        // Validate coordinates
        if (!GeocodingService.validateCoordinates(lat, lng)) {
            throw new Error('Invalid coordinates provided');
        }
    
        // Create red marker icon
        const redIcon = L.icon({
            iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
            shadowSize: [41, 41]
        });
    
        // Create marker with red icon
        const marker = L.marker([lat, lng], { icon: redIcon }).addTo(this.map);
        
        // Assign unique ID
        const markerId = this.markerCounter++;
        marker._customId = markerId;
        
        // Store estate data
        marker._estateData = { price, area };
        
        // Add to markers array
        this.markers.push(marker);
        
        // Create popup content
        const popupContent = this.createPopupContent(markerId, label, address, lat, lng, price, area);
        marker.bindPopup(popupContent);
        
        // Conditionally open popup and center map
        if (openPopup) {
            marker.openPopup();
        }
        if (autoPan) {
            this.map.setView([lat, lng], CONFIG.map.markerZoom);
        }
        
        // Update sidebar
        this.updateSidebar();
        
        return marker;
    }

    /**
     * Create popup content HTML
     */
    createPopupContent(markerId, label, address, lat, lng, price = null, area = null) {
        let estateInfo = '';
        
        if (price || area) {
            estateInfo = `
                <div class="estate-info">
                    ${price ? `<div class="estate-price"><strong>Giá:</strong> ${price}</div>` : ''}
                    ${area ? `<div class="estate-area"><strong>Diện tích:</strong> ${area}</div>` : ''}
                </div>
            `;
        }
        
        return `
            <div class="marker-popup">
                <div class="marker-popup-header">
                    <b>${label}</b>
                </div>
                ${address ? `<div class="marker-address">${address}</div>` : ''}
                ${estateInfo}
                <div class="marker-coordinates">
                    ${lat.toFixed(6)}, ${lng.toFixed(6)}
                </div>
                <div class="marker-actions">
                    <button onclick="window.mapManager.deleteMarker(${markerId})" class="delete-btn">
                        Xóa
                    </button>
                </div>
            </div>
        `;
    }

    /**
     * Delete a specific marker
     */
    deleteMarker(markerId) {
        const markerIndex = this.markers.findIndex(marker => marker._customId === markerId);
        
        if (markerIndex !== -1) {
            // Remove marker from map
            this.map.removeLayer(this.markers[markerIndex]);
            
            // Remove from array
            this.markers.splice(markerIndex, 1);
            
            // Update sidebar
            this.updateSidebar();
        }
    }

    /**
     * Delete all markers
     */
    deleteAllMarkers() {
        // Remove all markers from map
        this.markers.forEach(marker => {
            if (marker) {
                this.map.removeLayer(marker);
            }
        });
        
        // Clear array
        this.markers = [];
        
        // Update sidebar
        this.updateSidebar();
    }

    /**
     * Update marker count display
     */
    updateMarkerCount() {
        const countElement = this.sidebar.count || document.getElementById('markerCount');
        if (countElement) {
            countElement.textContent = this.markers.length;
        }
    }

    /**
     * Update sidebar list and count
     */
    updateSidebar() {
        // Update count
        this.updateMarkerCount();

        // Render list
        if (!this.sidebar.list) {
            this.sidebar.list = document.getElementById('markerList');
        }
        const list = this.sidebar.list;
        if (!list) return;

        // Clear
        list.innerHTML = '';

        // Build items
        this.markers.forEach((marker) => {
            const latLng = marker.getLatLng();
            // Extract label from popup (first <b>...</b>) if exists
            let label = 'Marker';
            const popup = marker.getPopup();
            if (popup) {
                const html = popup.getContent();
                const match = html && html.match(/<b>(.*?)<\/b>/);
                if (match && match[1]) label = match[1];
            }

            const li = document.createElement('li');
            const left = document.createElement('div');
            left.className = 'marker-item-left';
            const title = document.createElement('div');
            title.className = 'marker-item-title';
            title.textContent = label;
            const sub = document.createElement('div');
            sub.className = 'marker-item-sub';
            sub.textContent = `${latLng.lat.toFixed(6)}, ${latLng.lng.toFixed(6)}`;
            left.appendChild(title);
            left.appendChild(sub);

            const actions = document.createElement('div');
            actions.className = 'marker-actions';
            const zoomBtn = document.createElement('button');
            zoomBtn.className = 'btn-small btn-zoom';
            zoomBtn.textContent = 'Zoom';
            zoomBtn.addEventListener('click', () => {
                this.map.setView([latLng.lat, latLng.lng], CONFIG.map.markerZoom);
                marker.openPopup();
            });
            const delBtn = document.createElement('button');
            delBtn.className = 'btn-small btn-delete';
            delBtn.textContent = 'Xóa';
            delBtn.style.background = 'red';
            delBtn.addEventListener('click', () => this.deleteMarker(marker._customId));
            actions.appendChild(zoomBtn);
            actions.appendChild(delBtn);

            li.appendChild(left);
            li.appendChild(actions);
            list.appendChild(li);
        });
    }

    /**
     * Get all markers
     */
    getMarkers() {
        return [...this.markers];
    }

    /**
     * Get marker count
     */
    getMarkerCount() {
        return this.markers.length;
    }

    /**
     * Fit map view to show all markers
     */
    fitToMarkers() {
        if (this.markers.length === 0) {
            this.map.setView(CONFIG.map.defaultCenter, CONFIG.map.defaultZoom);
            return;
        }

        const group = new L.featureGroup(this.markers);
        this.map.fitBounds(group.getBounds().pad(0.1));
    }

    /**
     * Export markers data
     */
    exportMarkersData() {
        return this.markers.map(marker => {
            const latLng = marker.getLatLng();
            const popup = marker.getPopup();
            
            return {
                id: marker._customId,
                latitude: latLng.lat,
                longitude: latLng.lng,
                popupContent: popup ? popup.getContent() : null
            };
        });
    }
}

// Create global instance
let mapManager;