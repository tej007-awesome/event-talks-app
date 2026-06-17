from flask import Flask, render_template, jsonify, request
import feedparser
import requests
import time
import os

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_DURATION = 300  # 5 minutes cache
feed_cache = {
    "data": None,
    "last_fetched": 0
}

def fetch_feed(force_refresh=False):
    now = time.time()
    # Return cache if valid and not force_refresh
    if not force_refresh and feed_cache["data"] is not None and (now - feed_cache["last_fetched"] < CACHE_DURATION):
        return feed_cache["data"], True  # Data, Cache Hit
    
    try:
        # Use a realistic User-Agent to avoid getting blocked or rate-limited
        headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        parsed = feedparser.parse(response.content)
        
        entries = []
        for entry in parsed.entries:
            # Try to get the rich HTML content, falling back to summary
            content_val = ""
            if "content" in entry and len(entry.content) > 0:
                content_val = entry.content[0].value
            elif "summary" in entry:
                content_val = entry.summary
                
            entries.append({
                "id": entry.get("id", ""),
                "title": entry.get("title", ""),  # Usually the date (e.g. "June 16, 2026")
                "link": entry.get("link", ""),
                "updated": entry.get("updated", ""),
                "content": content_val
            })
            
        feed_cache["data"] = entries
        feed_cache["last_fetched"] = now
        return entries, False  # Data, Cache Miss
    except Exception as e:
        print(f"Error fetching feed: {e}")
        # If fetching fails but we have stale cache, return it
        if feed_cache["data"] is not None:
            return feed_cache["data"], True
        raise e

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    force_refresh = request.args.get("refresh", "false").lower() == "true"
    try:
        entries, is_cached = fetch_feed(force_refresh=force_refresh)
        return jsonify({
            "success": True,
            "cached": is_cached,
            "last_fetched": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(feed_cache["last_fetched"])),
            "entries": entries
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
