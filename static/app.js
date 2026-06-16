document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = refreshBtn.querySelector('.spinner-icon');
    const searchInput = document.getElementById('search-input');
    const typeFilters = document.getElementById('type-filters');
    const notesFeed = document.getElementById('notes-feed');
    const selectionBar = document.getElementById('selection-bar');
    const selectedCount = document.getElementById('selected-count');
    const clearSelectionBtn = document.getElementById('clear-selection-btn');
    const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
    const statusMessage = document.getElementById('status-message');
    
    // Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const closeModalBtn = document.getElementById('close-modal-btn');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const copyTweetBtn = document.getElementById('copy-tweet-btn');
    const postTweetBtn = document.getElementById('post-tweet-btn');

    // App State
    let allNotes = [];
    let selectedNotes = new Set();
    let currentFilterType = 'all';
    let currentSearchQuery = '';

    // Fetch notes on load
    fetchNotes();

    // Event Listeners
    refreshBtn.addEventListener('click', fetchNotes);
    
    searchInput.addEventListener('input', (e) => {
        currentSearchQuery = e.target.value.toLowerCase();
        filterAndRenderNotes();
    });

    typeFilters.addEventListener('click', (e) => {
        const targetButton = e.target.closest('.filter-tag');
        if (!targetButton) return;

        // Toggle active status in UI
        typeFilters.querySelectorAll('.filter-tag').forEach(btn => btn.classList.remove('active'));
        targetButton.classList.add('active');

        currentFilterType = targetButton.dataset.type;
        filterAndRenderNotes();
    });

    clearSelectionBtn.addEventListener('click', () => {
        selectedNotes.clear();
        updateSelectionUI();
        renderNotes(getActiveNotes());
    });

    // Close Modal actions
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.querySelector('.modal-overlay').addEventListener('click', closeTweetModal);
    
    // Textarea character limit warning
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Tweet actions
    tweetSelectedBtn.addEventListener('click', () => {
        openTweetModal(getSelectedTweetText());
    });

    copyTweetBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(tweetTextarea.value).then(() => {
            const originalText = copyTweetBtn.innerHTML;
            copyTweetBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
            copyTweetBtn.classList.add('btn-primary');
            setTimeout(() => {
                copyTweetBtn.innerHTML = originalText;
                copyTweetBtn.classList.remove('btn-primary');
            }, 2000);
        });
    });

    postTweetBtn.addEventListener('click', () => {
        const text = encodeURIComponent(tweetTextarea.value);
        window.open(`https://x.com/intent/tweet?text=${text}`, '_blank');
        closeTweetModal();
    });

    // Fetch releases logic
    async function fetchNotes() {
        showLoadingState();
        hideStatusMessage();
        
        try {
            const response = await fetch('/api/notes');
            const data = await response.json();
            
            if (data.success) {
                allNotes = data.notes;
                // Keep selections that still exist
                const validIds = new Set(allNotes.map(n => n.id));
                selectedNotes = new Set([...selectedNotes].filter(id => validIds.has(id)));
                
                filterAndRenderNotes();
                updateSelectionUI();
                showStatusMessage('Successfully loaded BigQuery release notes.', 'success');
            } else {
                showStatusMessage(data.error || 'Failed to fetch release notes.', 'error');
                notesFeed.innerHTML = `<div class="status-message error"><i class="fa-solid fa-circle-exclamation"></i> Error: ${data.error}</div>`;
            }
        } catch (error) {
            console.error('Fetch error:', error);
            showStatusMessage('Network error occurred. Please try again.', 'error');
            notesFeed.innerHTML = `<div class="status-message error"><i class="fa-solid fa-triangle-exclamation"></i> Network error: Could not reach the server.</div>`;
        } finally {
            hideLoadingState();
        }
    }

    function showLoadingState() {
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
        // Keep notes readable if loaded, but if empty, show skeleton
        if (allNotes.length === 0) {
            notesFeed.innerHTML = `
                <div class="shimmer-card"></div>
                <div class="shimmer-card"></div>
                <div class="shimmer-card"></div>
            `;
        }
    }

    function hideLoadingState() {
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }

    function showStatusMessage(text, type) {
        statusMessage.textContent = text;
        statusMessage.className = `status-message ${type}`;
        
        // Auto hide after 4 seconds
        setTimeout(hideStatusMessage, 4000);
    }

    function hideStatusMessage() {
        statusMessage.classList.add('hidden');
    }

    // Filtering & Rendering
    function getActiveNotes() {
        return allNotes.filter(note => {
            const matchesType = currentFilterType === 'all' || note.type === currentFilterType;
            
            // Clean content text for searching
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = note.content;
            const textContent = tempDiv.textContent || tempDiv.innerText || '';
            
            const matchesSearch = note.date.toLowerCase().includes(currentSearchQuery) || 
                                  note.type.toLowerCase().includes(currentSearchQuery) || 
                                  textContent.toLowerCase().includes(currentSearchQuery);
            
            return matchesType && matchesSearch;
        });
    }

    function filterAndRenderNotes() {
        const filtered = getActiveNotes();
        renderNotes(filtered);
    }

    function renderNotes(notes) {
        if (notes.length === 0) {
            notesFeed.innerHTML = `
                <div class="note-card" style="grid-column: 1 / -1; justify-content: center; align-items: center; padding: 3rem; text-align: center; border-style: dashed;">
                    <i class="fa-solid fa-folder-open" style="font-size: 2.5rem; color: var(--text-muted); margin-bottom: 1rem;"></i>
                    <p style="color: var(--text-secondary); font-weight: 500;">No updates found matching your filters.</p>
                </div>
            `;
            return;
        }

        notesFeed.innerHTML = '';
        notes.forEach(note => {
            const card = document.createElement('article');
            const isSelected = selectedNotes.has(note.id);
            
            card.className = `note-card type-${note.type.toLowerCase()} ${isSelected ? 'selected' : ''}`;
            card.dataset.id = note.id;
            
            card.innerHTML = `
                <div class="card-header-meta">
                    <div class="card-badges">
                        <span class="badge-type">${note.type}</span>
                        <span class="badge-date">${note.date}</span>
                    </div>
                    <div class="card-select-indicator">
                        <i class="fa-solid fa-check"></i>
                    </div>
                </div>
                <div class="note-content">
                    ${note.content}
                </div>
                <div class="card-actions">
                    <button class="card-tweet-btn" data-id="${note.id}">
                        <i class="fa-brands fa-x-twitter"></i> Tweet this
                    </button>
                </div>
            `;

            // Toggle select on card click (excluding direct clicks on links or the single tweet button)
            card.addEventListener('click', (e) => {
                if (e.target.closest('a') || e.target.closest('.card-tweet-btn')) {
                    return; 
                }
                
                toggleNoteSelection(note.id);
            });

            // "Tweet this" single button click handler
            const tweetBtn = card.querySelector('.card-tweet-btn');
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                openTweetModal(getSingleTweetText(note));
            });

            notesFeed.appendChild(card);
        });
    }

    function toggleNoteSelection(noteId) {
        if (selectedNotes.has(noteId)) {
            selectedNotes.delete(noteId);
        } else {
            selectedNotes.add(noteId);
        }
        
        // Visual toggle on the card itself without full redraw
        const card = notesFeed.querySelector(`[data-id="${noteId}"]`);
        if (card) {
            card.classList.toggle('selected');
        }
        
        updateSelectionUI();
    }

    function updateSelectionUI() {
        const count = selectedNotes.size;
        selectedCount.textContent = count;
        
        if (count > 0) {
            selectionBar.classList.remove('hidden');
        } else {
            selectionBar.classList.add('hidden');
        }
    }

    // Tweet Formatting Helpers
    function cleanHtmlForTweet(html) {
        // Replace links with their text and URL or just clear other elements
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        
        // Format links like "Google (link)" or similar, or just text
        const links = tempDiv.querySelectorAll('a');
        links.forEach(a => {
            const href = a.getAttribute('href');
            if (href) {
                // If it's a relative link, prefix it with GCP docs path
                const absoluteUrl = href.startsWith('http') ? href : `https://docs.cloud.google.com${href}`;
                // Keep standard link style or simply text
                a.textContent = `${a.textContent} (${absoluteUrl})`;
            }
        });

        // Handle code tags
        const codes = tempDiv.querySelectorAll('code');
        codes.forEach(code => {
            code.textContent = `\`${code.textContent}\``;
        });

        return tempDiv.textContent || tempDiv.innerText || '';
    }

    function getSingleTweetText(note) {
        const cleanContent = cleanHtmlForTweet(note.content);
        const linkStr = note.link ? `\n\nDocs: ${note.link}` : '';
        const tweetText = `📢 BigQuery Release Note [${note.date}] (${note.type}):\n\n${cleanContent}${linkStr}\n\n#BigQuery #GoogleCloud`;
        return truncateTweet(tweetText);
    }

    function getSelectedTweetText() {
        const selectedList = allNotes.filter(n => selectedNotes.has(n.id));
        if (selectedList.length === 0) return '';
        
        if (selectedList.length === 1) {
            return getSingleTweetText(selectedList[0]);
        }

        // Multi-tweet summary style
        let tweetText = `🚀 Latest BigQuery Updates:\n\n`;
        selectedList.forEach((note) => {
            const summary = cleanHtmlForTweet(note.content).substring(0, 100);
            tweetText += `• [${note.type}] ${summary}...\n`;
        });
        
        tweetText += `\nRead more details in BigQuery Release Notes!\n\n#BigQuery #GoogleCloud`;
        return truncateTweet(tweetText);
    }

    function truncateTweet(text) {
        // Alert users but let them edit if it exceeds X limit (280 characters)
        return text;
    }

    // Modal Control
    function openTweetModal(text) {
        tweetTextarea.value = text;
        tweetModal.classList.remove('hidden');
        updateCharCounter();
        tweetTextarea.focus();
    }

    function closeTweetModal() {
        tweetModal.classList.add('hidden');
    }

    function updateCharCounter() {
        const length = tweetTextarea.value.length;
        charCounter.textContent = `${length} / 280`;
        
        if (length > 280) {
            charCounter.className = 'char-counter limit-exceeded';
        } else if (length > 250) {
            charCounter.className = 'char-counter limit-warn';
        } else {
            charCounter.className = 'char-counter';
        }
    }
});
