// State Management
let allUpdates = [];
let filteredUpdates = [];
let currentCategory = 'all';
let searchQuery = '';
let selectedUpdateForTweet = null;

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const btnText = document.getElementById('btn-text');
const spinner = document.getElementById('spinner');
const cacheInfo = document.getElementById('cache-info');
const searchInput = document.getElementById('search-input');
const categoryTabs = document.querySelectorAll('.tab-btn');
const loader = document.getElementById('loader');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');
const retryBtn = document.getElementById('retry-btn');
const feedContainer = document.getElementById('feed-container');
const noResults = document.getElementById('no-results');
const exportCsvBtn = document.getElementById('export-csv-btn');

// Stats Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const statAnnouncements = document.getElementById('stat-announcements');
const statIssues = document.getElementById('stat-issues');
const statCards = document.querySelectorAll('.stat-card');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const tweetTextarea = document.getElementById('tweet-text');
const charCount = document.getElementById('char-count');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const postTweetBtn = document.getElementById('post-tweet-btn');
const toast = document.getElementById('toast');
const themeToggle = document.getElementById('theme-toggle');

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes(false);
    
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));
    exportCsvBtn.addEventListener('click', exportToCSV);
    
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });
    
    // Search input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase();
        const searchBox = document.querySelector('.search-box');
        if (searchQuery.length > 0) {
            searchBox.classList.add('search-input-active');
        } else {
            searchBox.classList.remove('search-input-active');
        }
        applyFilters();
    });

    // Category Tabs
    categoryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            categoryTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentCategory = tab.dataset.category;
            
            // Sync with stats panel highlights
            updateStatsHighlights(currentCategory);
            
            applyFilters();
        });
    });

    // Stats Cards Click
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const type = card.dataset.type;
            
            // Find matching tab and click it
            const matchingTab = Array.from(categoryTabs).find(tab => tab.dataset.category === type);
            if (matchingTab) {
                matchingTab.click();
            }
        });
    });

    // Modal Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    
    tweetTextarea.addEventListener('input', updateCharCount);
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    postTweetBtn.addEventListener('click', postTweetToX);
});

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading();
    
    if (forceRefresh) {
        spinner.classList.add('rotating');
        btnText.textContent = "Refreshing...";
        refreshBtn.disabled = true;
    }
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        
        if (data.success) {
            processFeedData(data.entries);
            updateCacheInfo(data.cached, data.last_fetched);
            showContent();
        } else {
            throw new Error(data.error || "Failed to parse release notes");
        }
    } catch (error) {
        console.error("Fetch error:", error);
        showError(error.message);
    } finally {
        if (forceRefresh) {
            spinner.classList.remove('rotating');
            btnText.textContent = "Refresh Feed";
            refreshBtn.disabled = false;
        }
    }
}

// Process Feed Data and extract individual updates
function processFeedData(entries) {
    allUpdates = [];
    
    entries.forEach(entry => {
        const parsedUpdates = parseEntryContent(entry);
        allUpdates = allUpdates.concat(parsedUpdates);
    });
    
    calculateStats();
    applyFilters();
}

// Parse entry HTML using DOMParser to segment updates by H3 tags
function parseEntryContent(entry) {
    const parser = new DOMParser();
    // Wrap content in a body tag to parse properly
    const doc = parser.parseFromString(`<body>${entry.content}</body>`, 'text/html');
    
    const h3s = doc.querySelectorAll('body > h3');
    const updates = [];
    
    // If no H3 tags, treat the whole entry content as one general update
    if (h3s.length === 0) {
        updates.push({
            id: `${entry.id}-0`,
            date: entry.title,
            type: 'Update',
            contentHtml: entry.content,
            contentText: doc.body.textContent.trim(),
            link: entry.link
        });
        return updates;
    }
    
    h3s.forEach((h3, index) => {
        const type = h3.textContent.trim();
        const contentNodes = [];
        
        let sibling = h3.nextSibling;
        while (sibling && sibling.tagName !== 'H3') {
            contentNodes.push(sibling.cloneNode(true));
            sibling = sibling.nextSibling;
        }
        
        const tempDiv = document.createElement('div');
        contentNodes.forEach(node => tempDiv.appendChild(node));
        
        // Ensure all links inside the content open in a new tab
        tempDiv.querySelectorAll('a').forEach(a => {
            a.setAttribute('target', '_blank');
            a.setAttribute('rel', 'noopener noreferrer');
        });
        
        const contentHtml = tempDiv.innerHTML;
        const contentText = tempDiv.textContent.replace(/\s+/g, ' ').trim();
        
        updates.push({
            id: `${entry.id}-${index}`,
            date: entry.title,
            type: type,
            contentHtml: contentHtml,
            contentText: contentText,
            link: entry.link
        });
    });
    
    return updates;
}

// Stats Calculation
function calculateStats() {
    let counts = {
        total: allUpdates.length,
        feature: 0,
        announcement: 0,
        issue: 0
    };
    
    allUpdates.forEach(update => {
        const type = update.type.toLowerCase();
        if (type.includes('feature')) counts.feature++;
        else if (type.includes('announcement')) counts.announcement++;
        else if (type.includes('issue') || type.includes('bug')) counts.issue++;
    });
    
    statTotal.textContent = counts.total;
    statFeatures.textContent = counts.feature;
    statAnnouncements.textContent = counts.announcement;
    statIssues.textContent = counts.issue;
}

// Update Highlights on Sidebar Stats Cards
function updateStatsHighlights(category) {
    statCards.forEach(card => {
        if (card.dataset.type === category) {
            card.classList.add('active');
        } else {
            card.classList.remove('active');
        }
    });
}

// Filtering Logic
function applyFilters() {
    filteredUpdates = allUpdates.filter(update => {
        // 1. Category Filter
        const type = update.type.toLowerCase();
        let matchesCategory = false;
        
        if (currentCategory === 'all') {
            matchesCategory = true;
        } else if (currentCategory === 'feature') {
            matchesCategory = type.includes('feature');
        } else if (currentCategory === 'announcement') {
            matchesCategory = type.includes('announcement');
        } else if (currentCategory === 'issue') {
            matchesCategory = type.includes('issue') || type.includes('bug');
        } else if (currentCategory === 'deprecation') {
            matchesCategory = type.includes('deprecation') || type.includes('deprecate');
        }
        
        // 2. Search Query Filter
        let matchesSearch = true;
        if (searchQuery) {
            matchesSearch = update.contentText.toLowerCase().includes(searchQuery) ||
                            update.type.toLowerCase().includes(searchQuery) ||
                            update.date.toLowerCase().includes(searchQuery);
        }
        
        return matchesCategory && matchesSearch;
    });
    
    renderFeed();
}

// Render feed list onto UI
function renderFeed() {
    feedContainer.innerHTML = '';
    
    if (filteredUpdates.length === 0) {
        feedContainer.classList.add('hidden');
        noResults.classList.remove('hidden');
        return;
    }
    
    noResults.classList.add('hidden');
    feedContainer.classList.remove('hidden');
    
    filteredUpdates.forEach(update => {
        const card = document.createElement('article');
        card.className = 'update-card';
        
        // Get badge class based on type
        const typeLower = update.type.toLowerCase();
        let badgeClass = 'badge-general';
        if (typeLower.includes('feature')) badgeClass = 'badge-feature';
        else if (typeLower.includes('issue') || typeLower.includes('bug')) badgeClass = 'badge-issue';
        else if (typeLower.includes('announcement')) badgeClass = 'badge-announcement';
        else if (typeLower.includes('deprecation')) badgeClass = 'badge-deprecation';
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-meta">
                    <span class="badge ${badgeClass}">${update.type}</span>
                    <time class="card-date">${update.date}</time>
                </div>
                <a href="${update.link}" target="_blank" rel="noopener noreferrer" class="btn-card-action" title="View official release notes for this day">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                    </svg>
                    Source
                </a>
            </div>
            
            <div class="card-body">
                ${update.contentHtml}
            </div>
            
            <div class="card-actions">
                <span class="text-muted" style="font-size: 0.75rem;">BigQuery Docs</span>
                <div class="card-action-buttons">
                    <button class="btn-card-action btn-copy-action" data-id="${update.id}" title="Copy release note text to clipboard">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                        Copy
                    </button>
                    <button class="btn-card-action btn-tweet-action" data-id="${update.id}">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                        </svg>
                        Tweet This
                    </button>
                </div>
            </div>
        `;
        
        feedContainer.appendChild(card);
    });
    
    // Add click listeners to copy buttons
    document.querySelectorAll('.btn-copy-action').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const updateId = btn.dataset.id;
            const update = allUpdates.find(u => u.id === updateId);
            if (update) {
                copyUpdateToClipboard(update);
            }
        });
    });

    // Add click listeners to tweet buttons
    document.querySelectorAll('.btn-tweet-action').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const updateId = btn.dataset.id;
            const update = allUpdates.find(u => u.id === updateId);
            if (update) {
                openTweetModal(update);
            }
        });
    });
}

// Tweet Modal Management
function openTweetModal(update) {
    selectedUpdateForTweet = update;
    
    // Construct default tweet text
    const defaultTweet = constructDefaultTweet(update);
    tweetTextarea.value = defaultTweet;
    
    updateCharCount();
    
    tweetModal.classList.add('active');
    tweetTextarea.focus();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
    selectedUpdateForTweet = null;
}

function constructDefaultTweet(update) {
    const header = `BigQuery ${update.type} (${update.date}): `;
    const link = update.link;
    const hashtags = ` #BigQuery #GCP`;
    
    // In actual tweets, URLs are always counted as 23 characters
    const urlLengthInTweet = 23;
    const padding = 2; // Spaces between segments
    const reservedLength = header.length + urlLengthInTweet + hashtags.length + padding;
    const availableLength = 280 - reservedLength;
    
    let textSnippet = update.contentText;
    if (textSnippet.length > availableLength) {
        textSnippet = textSnippet.substring(0, availableLength - 3) + '...';
    }
    
    return `${header}"${textSnippet}"\n\nRead more: ${link}${hashtags}`;
}

function updateCharCount() {
    const text = tweetTextarea.value;
    
    // Twitter counts links as 23 characters. We should find links in the text and adjust character count.
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    const urls = text.match(urlRegex) || [];
    
    let length = text.length;
    urls.forEach(url => {
        length = length - url.length + 23;
    });
    
    charCount.textContent = length;
    
    // Styling the character count based on limits
    const counterElement = document.querySelector('.tweet-char-counter');
    if (length > 280) {
        counterElement.className = 'tweet-char-counter danger';
        postTweetBtn.disabled = true;
    } else if (length > 260) {
        counterElement.className = 'tweet-char-counter warning';
        postTweetBtn.disabled = false;
    } else {
        counterElement.className = 'tweet-char-counter';
        postTweetBtn.disabled = false;
    }
}

function copyTweetToClipboard() {
    tweetTextarea.select();
    navigator.clipboard.writeText(tweetTextarea.value)
        .then(() => {
            showToast("Tweet copied to clipboard!");
        })
        .catch(err => {
            console.error('Could not copy text: ', err);
            showToast("Failed to copy text", true);
        });
}

function postTweetToX() {
    const text = tweetTextarea.value;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
    closeTweetModal();
}

// State display helpers
function showLoading() {
    loader.classList.remove('hidden');
    feedContainer.classList.add('hidden');
    errorMessage.classList.add('hidden');
    noResults.classList.add('hidden');
}

function showContent() {
    loader.classList.add('hidden');
    // feedContainer visibility is managed by applyFilters()
}

function showError(msg) {
    loader.classList.add('hidden');
    feedContainer.classList.add('hidden');
    noResults.classList.add('hidden');
    errorMessage.classList.remove('hidden');
    errorText.textContent = msg;
}

function updateCacheInfo(isCached, lastFetchedTime) {
    if (isCached) {
        cacheInfo.textContent = `Cached (Updated: ${lastFetchedTime})`;
    } else {
        cacheInfo.textContent = `Live (Fetched: ${lastFetchedTime})`;
    }
}

function showToast(message, isError = false) {
    toast.textContent = message;
    if (isError) {
        toast.style.backgroundColor = '#ef4444';
    } else {
        toast.style.backgroundColor = '#10b981';
    }
    toast.classList.add('active');
    
    setTimeout(() => {
        toast.classList.remove('active');
    }, 3000);
}

function copyUpdateToClipboard(update) {
    const textToCopy = `BigQuery ${update.type} (${update.date}):\n${update.contentText}\n\nRead more: ${update.link}`;
    navigator.clipboard.writeText(textToCopy)
        .then(() => {
            showToast("Update copied to clipboard!");
        })
        .catch(err => {
            console.error('Could not copy update: ', err);
            showToast("Failed to copy update text", true);
        });
}

function exportToCSV() {
    if (filteredUpdates.length === 0) {
        showToast("No updates to export", true);
        return;
    }
    
    // CSV columns: Date, Type, Content, Link
    const headers = ["Date", "Type", "Content", "Link"];
    
    const escapeCSV = (text) => {
        if (!text) return '""';
        return '"' + text.replace(/"/g, '""').replace(/\r?\n|\r/g, ' ').trim() + '"';
    };
    
    const csvRows = [
        headers.join(','),
        ...filteredUpdates.map(update => [
            escapeCSV(update.date),
            escapeCSV(update.type),
            escapeCSV(update.contentText),
            escapeCSV(update.link)
        ].join(','))
    ];
    
    try {
        const blob = new Blob([csvRows.join("\n")], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `bigquery_releases_${currentCategory}_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast("Exported to CSV successfully!");
    } catch (err) {
        console.error('CSV export failed: ', err);
        showToast("Failed to export CSV", true);
    }
}
