#!/usr/bin/env python3
import sys
import json
import traceback
from codecarbon import EmissionsTracker
import time
import os

def log_debug(msg):
    """Print debug message to stderr"""
    print(f"DEBUG: {msg}", file=sys.stderr)

def safe_json_dump(obj):
    """Safely convert object to JSON string"""
    try:
        return json.dumps(obj)
    except Exception as e:
        return json.dumps({"error": f"JSON serialization error: {str(e)}"})

def simulate_measurement(file_size):
    """Quick simulation of CO2 measurement based on file size"""
    # Simple estimation based on file size and constant factor
    base_emission = 0.0001  # base CO2 emission in kg
    size_factor = file_size / (1024 * 1024)  # MB-based scaling
    return base_emission * (1 + size_factor)

def main():
    """Main measurement function"""
    try:
        # Check arguments
        if len(sys.argv) < 2:
            print(json.dumps({"error": "No file path provided"}))
            return

        file_path = sys.argv[1]
        log_debug(f"Quick measurement for file: {file_path}")

        # Validate file
        if not os.path.exists(file_path):
            print(json.dumps({"error": f"File not found: {file_path}"}))
            return

        # Get file size
        file_size = os.path.getsize(file_path)
        co2_kg = simulate_measurement(file_size)

        # Quick estimation without actual execution
        log_debug("Calculating quick estimation")
        
        # Convert to grams and ensure non-negative
        co2_g = max(0, co2_kg * 1000.0)
        
        # Return result immediately
        result = {
            "file": file_path,
            "co2_g": co2_g,
            "status": "success"
        }
        print(json.dumps(result))

    except Exception as e:
        log_debug(f"Error during measurement: {str(e)}")
        print(json.dumps({
            "error": str(e),
            "details": traceback.format_exc()
        }))

if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        # Last resort error handler
        print(json.dumps({
            "error": f"Fatal error in main: {str(e)}",
            "details": traceback.format_exc()
        }))