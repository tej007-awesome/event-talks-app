# BigQuery Release Notes Tracker

A modern, responsive web application and dashboard that aggregates, parses, and shares BigQuery release notes. The application is built with **Python Flask** (backend) and **Vanilla HTML, CSS, and JavaScript** (frontend). 

It dynamically segments Google's day-by-day release feeds, tracks category analytics, and features a built-in interactive **Tweet Composer** for broadcasting updates directly to X (formerly Twitter).

---

## ⚡ Key Features

- **DOM-based Feed Segmentation**: Parses Google's nested day-by-day release feed blocks and separates individual updates into readable cards based on release types (Features, Issues, Announcements, Deprecations).
- **Interactive Tweet Composer**: Automatically designs and formats tweets based on the selected update. It features an in-app preview, character count validations (adhering to Twitter's standard 23-character budget for links), and handles direct posting or copy-to-clipboard actions.
- **Sleek Slate Dark-Mode Design**: Premium user interface using CSS variables, custom typography (Outfit and Inter), smooth transition effects, and responsive layout adapters.
- **Dynamic Stats Tracker**: Aggregates and displays totals for each update category (Features, Announcements, Issues) in real-time.
- **Live Search & Filters**: Allows immediate filtering of release cards by category tab or keyword matching (text and date).
- **Smart Caching**: Fetches the official XML feed and caches it for 5 minutes to optimize performance, with a manual **Refresh Feed** control that forces a live cache-bypass fetch with a spinner.

---

## 🛠️ Technology Stack

- **Backend**: Python 3.13+, Flask, Requests, Feedparser
- **Frontend**: Vanilla HTML5, CSS3 (Custom Variables, Flexbox, CSS Grid), Vanilla JavaScript (ES6+, DOMParser API)
- **APIs**: Google Cloud Feeds (BigQuery Release Notes XML), Twitter/X Web Intents

---

## 📂 Project Directory Structure

```text
├── app.py                 # Flask server & in-memory caching endpoint
├── requirements.txt       # Python environment dependencies
├── .gitignore             # Git excluded directories and files
├── templates/
│   └── index.html         # Main dashboard HTML5 layout
├── static/
│   ├── css/
│   │   └── style.css      # Premium stylesheet (Layouts, themes, animations)
│   └── js/
│       └── app.js         # Frontend controller (Client-side feed segmentation)
└── README.md              # Project documentation
```

---

## 🚀 Getting Started

### 📋 Prerequisites
Make sure you have Python 3.13+ installed on your computer.

### 🔧 Installation & Setup

1. **Clone the Repository**:
   ```bash
   git clone git@github.com:<your-username>/event-talks-app.git
   cd event-talks-app
   ```

2. **Create and Activate a Virtual Environment**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the Flask Development Server**:
   ```bash
   python app.py
   ```

5. **Access the Dashboard**:
   Open your browser and navigate to:
   👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📝 License
This project is open-source and available under the MIT License.
