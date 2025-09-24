// Geocoding service using OpenStreetMap Nominatim API
class GeocodingService {
    constructor() {
        this.baseUrl = CONFIG.geocoding.baseUrl;
        this.userAgent = CONFIG.geocoding.userAgent;
        this.defaultParams = CONFIG.geocoding.params;
        this.requestDelay = CONFIG.geocoding.requestDelay;
        this.lastRequestTime = 0;
    }

    /**
     * Rate limiting to respect API guidelines
     */
    async rateLimit() {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        
        if (timeSinceLastRequest < this.requestDelay) {
            const waitTime = this.requestDelay - timeSinceLastRequest;
            await new Promise(resolve => setTimeout(resolve, waitTime));
        }
        
        this.lastRequestTime = Date.now();
    }

    /**
     * Geocode an address to coordinates
     */
    async geocodeAddress(address) {
        try {
            // Apply rate limiting
            await this.rateLimit();

            // Build query parameters
            const params = new URLSearchParams({
                ...this.defaultParams,
                q: address.trim()
            });

            // Make request
            const response = await fetch(`${this.baseUrl}?${params}`, {
                headers: {
                    'User-Agent': this.userAgent
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            // Process response
            if (data && data.length > 0) {
                const result = data[0];
                return {
                    latitude: parseFloat(result.lat),
                    longitude: parseFloat(result.lon),
                    display_name: result.display_name,
                    address: result.address || {},
                    importance: result.importance || 0,
                    place_id: result.place_id,
                    osm_type: result.osm_type,
                    osm_id: result.osm_id
                };
            }

            return null;
        } catch (error) {
            throw new Error('Failed to geocode address');
        }
    }

    /**
     * Reverse geocode coordinates to address
     */
    async reverseGeocode(lat, lng) {
        try {
            await this.rateLimit();

            const params = new URLSearchParams({
                lat: lat.toString(),
                lon: lng.toString(),
                format: 'json',
                addressdetails: 1
            });

            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, {
                headers: {
                    'User-Agent': this.userAgent
                }
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            if (data && data.display_name) {
                return {
                    display_name: data.display_name,
                    address: data.address || {}
                };
            }

            return null;
        } catch (error) {
            throw new Error('Failed to reverse geocode coordinates');
        }
    }

    /**
     * Validate coordinates
     */
    static validateCoordinates(lat, lng) {
        return (
            typeof lat === 'number' &&
            typeof lng === 'number' &&
            lat >= -90 &&
            lat <= 90 &&
            lng >= -180 &&
            lng <= 180 &&
            !isNaN(lat) &&
            !isNaN(lng)
        );
    }
}

// Create global instance
const geocodingService = new GeocodingService();