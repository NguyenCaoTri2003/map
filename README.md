# OpenStreetMap Geocoder

A Python library to convert addresses to latitude and longitude coordinates using OpenStreetMap's Nominatim API.

## Features

- **Address to Coordinates**: Convert any address to latitude/longitude
- **Reverse Geocoding**: Convert coordinates back to addresses
- **Rate Limiting**: Respects OpenStreetMap API guidelines
- **Error Handling**: Robust error handling for network and parsing issues
- **Easy Integration**: Simple API that works with your existing mapping projects

## Installation

1. Install the required dependencies:
```bash
pip install -r requirements.txt
```

## Quick Start

### Basic Usage

```python
from geocoder import OpenStreetMapGeocoder

# Initialize the geocoder
geocoder = OpenStreetMapGeocoder()

# Convert address to coordinates
address = "1600 Pennsylvania Avenue NW, Washington, DC"
coords = geocoder.get_coordinates(address)

if coords:
    lat, lng = coords
    print(f"Coordinates: {lat}, {lng}")
else:
    print("Address not found")
```

### Advanced Usage

```python
# Get detailed information about an address
details = geocoder.geocode("Times Square, New York, NY")
if details:
    print(f"Latitude: {details['latitude']}")
    print(f"Longitude: {details['longitude']}")
    print(f"Display Name: {details['display_name']}")
    print(f"Place ID: {details['place_id']}")
    
    # Address components
    for key, value in details['address'].items():
        print(f"{key}: {value}")

# Reverse geocoding (coordinates to address)
reverse_result = geocoder.reverse_geocode(40.758896, -73.98513)
if reverse_result:
    print(f"Address: {reverse_result['display_name']}")
```

### Generate HTML Maps

Use the example script to generate interactive HTML maps:

```bash
python example_usage.py
```

This will:
1. Convert a list of addresses to coordinates
2. Generate an interactive HTML map with markers
3. Save the result as `geocoded_map.html`

## API Reference

### OpenStreetMapGeocoder Class

#### Constructor
```python
OpenStreetMapGeocoder(user_agent="MapsGeocoder/1.0", base_url="https://nominatim.openstreetmap.org")
```

#### Methods

##### `get_coordinates(address: str) -> Optional[Tuple[float, float]]`
Simple method to get just the coordinates for an address.

**Returns:** Tuple of (latitude, longitude) or None if not found

##### `geocode(address: str, limit: int = 1, country_codes: Optional[str] = None) -> Optional[Dict[str, Any]]`
Convert an address to coordinates with detailed information.

**Parameters:**
- `address`: The address to geocode
- `limit`: Maximum number of results to return (default: 1)
- `country_codes`: Comma-separated list of country codes to limit search

**Returns:** Dictionary with coordinates and address details, or None if not found

##### `reverse_geocode(latitude: float, longitude: float) -> Optional[Dict[str, Any]]`
Convert coordinates to an address (reverse geocoding).

**Parameters:**
- `latitude`: Latitude coordinate
- `longitude`: Longitude coordinate

**Returns:** Dictionary with address details, or None if not found

## Rate Limiting

The geocoder automatically implements rate limiting to respect OpenStreetMap's usage policy:
- Maximum 1 request per second
- Proper User-Agent header
- Session management for efficient requests

## Error Handling

The geocoder handles various error scenarios:
- Network connection issues
- Invalid addresses
- API rate limiting
- Malformed responses

All methods return `None` on error and print informative error messages.

## Examples

### Batch Processing

```python
addresses = [
    "Times Square, New York, NY",
    "Eiffel Tower, Paris, France",
    "Sydney Opera House, Sydney, Australia"
]

geocoder = OpenStreetMapGeocoder()
results = []

for address in addresses:
    coords = geocoder.get_coordinates(address)
    if coords:
        results.append({
            'address': address,
            'latitude': coords[0],
            'longitude': coords[1]
        })

print(f"Successfully geocoded {len(results)} addresses")
```

### Country-Specific Search

```python
# Search only in the United States
details = geocoder.geocode("Main Street", country_codes="us")
```

### Integration with Existing Maps

The geocoder works seamlessly with your existing HTML maps. You can use the coordinates to add markers to Leaflet maps:

```python
# Get coordinates for an address
coords = geocoder.get_coordinates("Your Address Here")
if coords:
    lat, lng = coords
    # Use these coordinates in your JavaScript map
    print(f"Add marker at: L.marker([{lat}, {lng}]).addTo(map)")
```

## Files

- `geocoder.py` - Main geocoder library
- `example_usage.py` - Example script showing how to use the geocoder
- `requirements.txt` - Python dependencies
- `README.md` - This documentation

## License

This project uses OpenStreetMap data which is licensed under the Open Database License (ODbL).

## Contributing

Feel free to submit issues and enhancement requests!
