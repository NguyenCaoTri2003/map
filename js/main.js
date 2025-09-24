// Main application controller
class App {
    constructor() {
        this.mapManager = null;
        this.geocodingService = null;
        this.ui = {
            addressInput: null,
            labelInput: null,
            addButton: null,
            deleteAllButton: null,
            loading: null,
            error: null
        };
        
        this.init();
    }

    /**
     * Initialize the application
     */
    async init() {
        try {
            // Wait for DOM to be ready
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => this.setup());
            } else {
                this.setup();
            }
        } catch (error) {
            // App initialization failed
        }
    }

    /**
     * Setup the application after DOM is ready
     */
    setup() {
        // Initialize services
        this.initializeServices();
        
        // Get UI elements
        this.initializeUI();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Load filter options first
        this.loadFilterOptions();
        
        // Auto-load data from backend instead of examples
        this.autoLoadData();
    }

    /**
     * Initialize services
     */
    initializeServices() {
        this.mapManager = new MapManager();
        this.geocodingService = geocodingService; // Use global instance
        
        // Make mapManager globally available for popup buttons
        window.mapManager = this.mapManager;
    }

    /**
     * Get UI elements
     */
    initializeUI() {
        // Manual input elements
        this.ui.addressInput = document.getElementById('address');
        this.ui.labelInput = document.getElementById('label');
        this.ui.addButton = document.getElementById('addMarkerBtn');
        
        // Backend data elements
        this.ui.loadDataButton = document.getElementById('loadDataBtn');
        this.ui.limitInput = document.getElementById('limitInput');
        this.ui.minPriceInput = document.getElementById('minPriceInput');
        this.ui.maxPriceInput = document.getElementById('maxPriceInput');
        this.ui.provinceSelect = document.getElementById("provinceSelect");
        this.ui.wardSelect = document.getElementById('wardSelect');
        this.ui.streetInput = document.getElementById('streetInput');
        this.ui.applyFilterButton = document.getElementById('applyFilterBtn');
        this.ui.clearFilterButton = document.getElementById('clearFilterBtn');
        
        // Control elements
        this.ui.deleteAllButton = document.getElementById('deleteAllBtn');
        this.ui.getStatsButton = document.getElementById('getStatsBtn');
        
        // Status elements
        this.ui.loading = document.getElementById('loading');
        this.ui.error = document.getElementById('error');
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Manual marker input
        this.ui.addButton.addEventListener('click', () => this.handleAddMarker());
        this.ui.addressInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddMarker();
        });
        this.ui.labelInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleAddMarker();
        });
        this.ui.addressInput.addEventListener('input', () => this.validateInputs());
        
        // Backend data loading
        this.ui.loadDataButton.addEventListener('click', () => this.handleLoadData());
        this.ui.applyFilterButton.addEventListener('click', () => this.handleApplyFilter());
        this.ui.clearFilterButton.addEventListener('click', () => this.handleClearFilter());
        
        // Control buttons
        this.ui.deleteAllButton.addEventListener('click', () => this.handleDeleteAll());
        this.ui.getStatsButton.addEventListener('click', () => this.handleGetStats());
    }

    /**
     * Handle adding a new marker with improved address search
     */
    async handleAddMarker() {
        const address = this.ui.addressInput.value.trim();
        const label = this.ui.labelInput.value.trim() || CONFIG.ui.defaultMarkerLabel;
        
        // Enhanced validation
        if (!this.validateAddressInput(address)) {
            return;
        }
        
        try {
            // Show loading state with better feedback
            this.setLoadingState(true);
            this.updateButtonState(true);
            
            // Geocode the address with retry mechanism
            const result = await this.searchAddressWithRetry(address);
            
            if (result) {
                // Add marker to map with estate data
                this.mapManager.addMarker(
                    result.latitude,
                    result.longitude,
                    label,
                    result.display_name
                );
                
                // Clear inputs and show success
                this.clearInputs();
                this.hideError();
                this.showSuccessMessage(label, result.display_name);
                
            } else {
                this.showError(CONFIG.ui.messages.notFound);
                this.ui.addressInput.focus();
            }
        } catch (error) {
            this.handleSearchError(error);
        } finally {
            this.setLoadingState(false);
            this.updateButtonState(false);
        }
    }

    /**
     * Handle deleting all markers
     */
    handleDeleteAll() {
        if (this.mapManager.getMarkerCount() === 0) {
            return;
        }
        
        if (confirm(CONFIG.ui.messages.confirmDeleteAll)) {
            this.mapManager.deleteAllMarkers();
        }
    }

    /**
     * Load example markers for demonstration
     */
    async loadMarkersData() {
        // Wait a bit to let the map fully load
        await new Promise(resolve => setTimeout(resolve, 500));
        
        try {
            let successCount = 0;
            let errorCount = 0;
            
            for (const example of CONFIG.examples) {
                const result = await this.geocodingService.geocodeAddress(example.address);
                
                if (result) {
                    this.mapManager.addMarker(
                        result.latitude,
                        result.longitude,
                        example.label,
                        result.display_name,    
                        example.price || null,
                        example.area || null,
                        false,
                        false
                    );
                    successCount++;
                } else {
                    errorCount++;
                }
                
                // Delay between requests
                await new Promise(resolve => setTimeout(resolve, CONFIG.geocoding.requestDelay));
            }
            
        } catch (error) {
            // Error loading example markers
        }
    }

    /**
     * Handle load data button click (reload with current limit)
     */
    async handleLoadData() {
        const limit = parseInt(this.ui.limitInput.value) || 10;
        await this.loadEstatesFromBackend({ limit });
    }

    /**
     * Handle apply filter button click
     */
    async handleApplyFilter() {
        const options = {
            limit: parseInt(this.ui.limitInput.value) || 100
        };

        // Add price filters
        if (this.ui.minPriceInput.value) {
            options.minPrice = parseFloat(this.ui.minPriceInput.value);
        }
        if (this.ui.maxPriceInput.value) {
            options.maxPrice = parseFloat(this.ui.maxPriceInput.value);
        }

        // Add location filters
        if (this.ui.wardSelect.value) {
            options.ward = this.ui.wardSelect.value;
        }
        if (this.ui.provinceSelect.value) {
            options.province = this.ui.provinceSelect.value;
        }
        if (this.ui.streetInput.value.trim()) {
            options.street = this.ui.streetInput.value.trim();
        }

        await this.loadEstatesFromBackend(options);
    }

    /**
     * Handle clear filter button click
     */
    handleClearFilter() {
        this.ui.minPriceInput.value = '';
        this.ui.maxPriceInput.value = '';
        this.ui.wardSelect.value = '';
        this.ui.streetInput.value = '';
        this.ui.limitInput.value = '100';
    }

    /**
     * Handle get stats button click
     */
    async handleGetStats() {
        try {
            const stats = await this.getBackendStats();
            if (stats) {
                const message = `📊 Thống kê dữ liệu:\n` +
                    `• Tổng: ${stats.total_raw_records} records\n` +
                    `• Đã xử lý: ${stats.processed_records} records\n` +
                    `• File: ${stats.file_exists ? '✅ OK' : '❌ Missing'}`;
                
                alert(message);
            } else {
                this.showError('Không thể lấy thống kê từ server');
            }
        } catch (error) {
            this.showError('Lỗi khi lấy thống kê');
        }
    }

    /**
     * Load filter options from backend and populate UI
     */
    async loadFilterOptions() {
        try {
            const filters = await this.getFilterOptions();
            if (filters && filters.locations) {
                // Populate province select
                const provinceSelect = this.ui.provinceSelect;
                provinceSelect.innerHTML = '<option value="">-- Chọn tỉnh/thành --</option>';
                
                filters.locations.forEach(province => {
                    const option = document.createElement('option');
                    option.value = province.id; 
                    option.textContent = province.name;
                    provinceSelect.appendChild(option);
                });

                // Khi chọn tỉnh thì load lại xã/phường
                provinceSelect.addEventListener('change', (e) => {
                    const selectedProvinceId = parseInt(e.target.value);
                    const selectedProvince = filters.locations.find(
                        p => p.id === selectedProvinceId
                    );

                    const wardSelect = this.ui.wardSelect;
                    wardSelect.innerHTML = '<option value="">-- Chọn xã/phường --</option>';

                    if (selectedProvince && selectedProvince.wards) {
                        selectedProvince.wards.forEach(ward => {
                            const option = document.createElement('option');
                            option.value = ward.id;  
                            option.textContent = ward.name;
                            wardSelect.appendChild(option);
                        });
                    }
                });
            }
        } catch (error) {
            console.error("Error loading filter options:", error);
        }
    }

    /**
     * Auto-load data when app starts
     */
    async autoLoadData() {
        // Wait a bit for map to initialize
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        try {
            this.updateLoadingMessage('Đang tải dữ liệu bất động sản...');
            await this.loadEstatesFromBackend({ limit: 10 });
        } catch (error) {
            // Fallback to examples if backend fails
            this.setLoadingState(true);
            await this.loadMarkersData();
            this.setLoadingState(false);
        }
    }

    /**
     * Validate address input with enhanced checks
     */
    validateAddressInput(address) {
        if (!address) {
            this.showError(CONFIG.ui.messages.noAddress);
            this.ui.addressInput.focus();
            return false;
        }
        
        if (address.length < 3) {
            this.showError('Địa chỉ phải có ít nhất 3 ký tự');
            this.ui.addressInput.focus();
            return false;
        }
        
        // Check for special characters that might cause issues
        const invalidChars = /[<>{}]/;
        if (invalidChars.test(address)) {
            this.showError('Địa chỉ chứa ký tự không hợp lệ');
            this.ui.addressInput.focus();
            return false;
        }
        
        return true;
    }

    /**
     * Search address with retry mechanism
     */
    async searchAddressWithRetry(address, maxRetries = 2) {
        let lastError;
        
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                // Update loading message for retry attempts
                if (attempt > 1) {
                    this.updateLoadingMessage(`Đang thử lại lần ${attempt}...`);
                }
                
                const result = await this.geocodingService.geocodeAddress(address);
                
                if (result) {
                    return result;
                }
                
                // If no result found, don't retry
                return null;
                
            } catch (error) {
                lastError = error;
                
                // Wait before retry (exponential backoff)
                if (attempt < maxRetries) {
                    const waitTime = Math.pow(2, attempt) * 1000; // 2s, 4s
                    await new Promise(resolve => setTimeout(resolve, waitTime));
                }
            }
        }
        
        throw lastError;
    }

    /**
     * Handle search errors with specific error messages
     */
    handleSearchError(error) {
        let errorMessage = CONFIG.ui.messages.error;
        
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            errorMessage = 'Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet.';
        } else if (error.message.includes('HTTP error! status: 429')) {
            errorMessage = 'Quá nhiều yêu cầu. Vui lòng thử lại sau vài giây.';
        } else if (error.message.includes('HTTP error! status: 403')) {
            errorMessage = 'Truy cập bị từ chối. Vui lòng thử lại sau.';
        } else if (error.message.includes('timeout')) {
            errorMessage = 'Yêu cầu hết thời gian chờ. Vui lòng thử lại.';
        }
        
        this.showError(errorMessage);
    }

    /**
     * Update loading message
     */
    updateLoadingMessage(message) {
        if (this.ui.loading) {
            this.ui.loading.textContent = message;
        }
    }

    /**
     * Update button state during search
     */
    updateButtonState(isSearching) {
        if (this.ui.addButton) {
            this.ui.addButton.disabled = isSearching;
            this.ui.addButton.textContent = isSearching ? 'Đang tìm kiếm...' : 'Thêm marker';
        }
    }

    /**
     * Show success message
     */
    showSuccessMessage(label, address) {
        // Create temporary success message
        const successDiv = document.createElement('div');
        successDiv.className = 'success-message';
        successDiv.textContent = `✓ Đã thêm "${label}" tại ${address}`;
        successDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4CAF50;
            color: white;
            padding: 12px 20px;
            border-radius: 4px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            z-index: 1000;
            font-size: 14px;
            max-width: 300px;
            word-wrap: break-word;
        `;
        
        document.body.appendChild(successDiv);
        
        // Remove after 3 seconds
        setTimeout(() => {
            if (successDiv.parentNode) {
                successDiv.parentNode.removeChild(successDiv);
            }
        }, 3000);
    }

    /**
     * Set loading state
     */
    setLoadingState(isLoading) {
        if (this.ui.loading) {
            this.ui.loading.style.display = isLoading ? 'block' : 'none';
        }
    }

    /**
     * Show error message
     */
    showError(message) {
        if (this.ui.error) {
            this.ui.error.textContent = message;
            this.ui.error.style.display = 'block';
        }
    }

    /**
     * Hide error message
     */
    hideError() {
        if (this.ui.error) {
            this.ui.error.style.display = 'none';
        }
    }

    /**
     * Clear input fields
     */
    clearInputs() {
        if (this.ui.addressInput) {
            this.ui.addressInput.value = '';
        }
        if (this.ui.labelInput) {
            this.ui.labelInput.value = '';
        }
    }

    /**
     * Validate inputs
     */
    validateInputs() {
        const address = this.ui.addressInput.value.trim();
        
        // Enable/disable button based on validation
        if (this.ui.addButton) {
            this.ui.addButton.disabled = !address || address.length < 3;
        }
    }

    /**
     * Open file picker, read a JSON file, and return filtered estate items
     */
    async readEstateJsonFile() {
        return new Promise((resolve, reject) => {
            try {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json,application/json';
                input.style.display = 'none';

                input.addEventListener('change', async (e) => {
                    try {
                        const file = e.target.files && e.target.files[0];
                        if (!file) {
                            reject(new Error('Không có file được chọn'));
                            return;
                        }
                        const text = await file.text();
                        let data;
                        try {
                            data = JSON.parse(text);
                        } catch (parseErr) {
                            reject(new Error('File JSON không hợp lệ'));
                            return;
                        }
                        const filtered = this.filterEstateFields(data);
                        resolve(filtered);
                    } catch (err) {
                        reject(err);
                    } finally {
                        if (input.parentNode) input.parentNode.removeChild(input);
                    }
                });

                document.body.appendChild(input);
                input.click();
            } catch (err) {
                reject(err);
            }
        });
    }

    /**
     * Transform raw estate JSON to required fields
     */
    filterEstateFields(data) {
        const items = Array.isArray(data)
            ? data
            : (data && Array.isArray(data.items) ? data.items : []);

        return items.map((item) => {
            const label = (item && (item['Địa_chỉ_mới'] || item.label)) || '';
            const address = (item && (item['Địa_chỉ_mới'] || item.address)) || '';
            const price = (item && (item['giá'] || item.price)) || '';
            const area = (item && ((item['diện_tích'] && item['diện_tích']['kích_thước']) || item.area)) || '';
            return { label, address, price, area };
        }).filter(r => r.label || r.address || r.price || r.area);
    }

    /**
     * Import examples from a JSON file
     */
    async importExamplesFromJsonFile() {
        try {
            this.setLoadingState(true);
            const filteredItems = await this.readEstateJsonFile();
            if (!filteredItems || filteredItems.length === 0) {
                this.showError('Không có dữ liệu hợp lệ trong file JSON');
                return;
            }

            // Replace examples in CONFIG
            CONFIG.examples = filteredItems.map(item => ({
                label: item.label || CONFIG.ui.defaultMarkerLabel,
                address: item.address || '',
                price: item.price || '',
                area: item.area || ''
            }));

            // Clear current markers and reload examples
            this.mapManager.deleteAllMarkers();
            await this.loadMarkersData();
            this.hideError();
            this.showSuccessMessage('Import', `Đã nạp ${filteredItems.length} địa chỉ từ JSON`);
        } catch (error) {
            this.showError(error.message || 'Lỗi khi import dữ liệu từ file JSON');
        } finally {
            this.setLoadingState(false);
        }
    }

    /**
     * Import examples from raw data
     */
    async importExamplesFromData(rawData) {
        try {
            this.setLoadingState(true);
            const filteredItems = this.filterEstateFields(rawData);
            if (!filteredItems || filteredItems.length === 0) {
                this.showError('Không có dữ liệu hợp lệ để import');
                return;
            }

            CONFIG.examples = filteredItems.map(item => ({
                label: item.label || CONFIG.ui.defaultMarkerLabel,
                address: item.address || '',
                price: item.price || '',
                area: item.area || ''
            }));

            this.mapManager.deleteAllMarkers();
            await this.loadMarkersData();
            this.hideError();
            this.showSuccessMessage('Import', `Đã nạp ${filteredItems.length} địa chỉ từ dữ liệu`);
        } catch (error) {
            this.showError(error.message || 'Lỗi khi import dữ liệu');
        } finally {
            this.setLoadingState(false);
        }
    }

    /**
     * Load estates from backend API with filtering
     */
    async loadEstatesFromBackend(options = {}) {
        try {
            this.setLoadingState(true);
            this.updateLoadingMessage('Đang tải dữ liệu từ server...');
            
            // Build query parameters
            const params = new URLSearchParams();
            params.append('limit', options.limit || 10);
            
            if (options.minPrice) params.append('min_price', options.minPrice);
            if (options.maxPrice) params.append('max_price', options.maxPrice);
            if (options.province) params.append('province_id', options.province);
            if (options.ward) params.append('ward_id', options.ward);
            if (options.street) params.append('street', options.street);
            
            const response = await fetch(`http://localhost:5000/api/estates?${params}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (!result.success) {
                throw new Error(result.error || 'Server trả về lỗi');
            }
            
            const estates = result.data;
            if (!estates || estates.length === 0) {
                this.showError('Không có dữ liệu phù hợp với bộ lọc');
                return;
            }
            
            // Update CONFIG.examples với dữ liệu từ backend
            CONFIG.examples = estates.map(item => ({
                label: item.label || CONFIG.ui.defaultMarkerLabel,
                address: item.address || '',
                price: item.price || '',
                area: item.area || ''
            }));
            
            // Clear current markers and load new ones
            this.mapManager.deleteAllMarkers();
            await this.loadMarkersData();
            this.hideError();
            
            const filterInfo = result.filters && Object.keys(result.filters).length > 0 
                ? ` (có áp dụng bộ lọc)` 
                : '';
            this.showSuccessMessage('✅ Thành công', `Đã tải ${estates.length} bất động sản${filterInfo}`);
            
        } catch (error) {
            let errorMessage = 'Lỗi khi tải dữ liệu từ server';
            
            if (error.message.includes('Failed to fetch')) {
                errorMessage = 'Không thể kết nối tới server. Hãy chắc chắn server đang chạy.';
            } else if (error.message.includes('HTTP error')) {
                errorMessage = `Lỗi server: ${error.message}`;
            }
            
            this.showError(errorMessage);
        } finally {
            this.setLoadingState(false);
        }
    }

    /**
     * Get filter options from backend
     */
    async getFilterOptions() {
        try {
            const response = await fetch('http://localhost:5000/api/estates/filters');
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                return result.filters;
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            return null;
        }
    }

    /**
     * Load estates with specific filters (convenience methods)
     */
    async loadEstatesByPrice(minPrice, maxPrice, limit = 100) {
        return this.loadEstatesFromBackend({
            limit,
            minPrice,
            maxPrice
        });
    }

    async loadEstatesByDistrict(ward, limit = 100) {
        return this.loadEstatesFromBackend({
            limit,
            ward
        });
    }

    async loadEstatesByStreet(street, limit = 100) {
        return this.loadEstatesFromBackend({
            limit,
            street
        });
    }

    /**
     * Get backend statistics
     */
    async getBackendStats() {
        try {
            const response = await fetch('http://localhost:5000/api/estates/stats');
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                return result.stats;
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            return null;
        }
    }
}

// Create global instance
const app = new App();
