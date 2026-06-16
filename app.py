import xml.etree.ElementTree as ET
import urllib.request
import re
from flask import Flask, render_template, jsonify

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Fetch the feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
            
        # Parse XML
        # Atom namespaces
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(xml_data)
        
        updates = []
        
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            date_str = title.text if title is not None else "Unknown Date"
            
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            link = link_elem.get('href') if link_elem is not None else ""
            
            content_elem = entry.find('atom:content', ns)
            if content_elem is None or content_elem.text is None:
                continue
                
            html_content = content_elem.text.strip()
            
            # Split HTML content by <h3> headers to extract individual updates
            # Example structure: <h3>Feature</h3><p>...</p><h3>Issue</h3><p>...</p>
            parts = re.split(r'<h3>(.*?)</h3>', html_content)
            
            # parts will look like: ['', 'Feature', '<p>...</p>', 'Issue', '<p>...</p>']
            # We skip the first element if it's empty
            if parts and parts[0] == '':
                parts = parts[1:]
                
            for i in range(0, len(parts), 2):
                if i + 1 < len(parts):
                    update_type = parts[i].strip()
                    update_html = parts[i+1].strip()
                    
                    # Generate a unique ID for selection
                    update_id = f"{date_str.replace(' ', '_').replace(',', '')}_{update_type}_{i}"
                    
                    updates.append({
                        "id": update_id,
                        "date": date_str,
                        "type": update_type,
                        "content": update_html,
                        "link": link
                    })
                    
        return updates, None
    except Exception as e:
        return [], str(e)

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/notes")
def get_release_notes():
    notes, error = fetch_and_parse_feed()
    if error:
        return jsonify({"success": False, "error": error}), 500
    return jsonify({"success": True, "notes": notes})

if __name__ == "__main__":
    app.run(debug=True, port=5000)
