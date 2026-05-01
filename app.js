// app.js
// Main JavaScript file for StudySync

import { db } from './firebase-config.js';
import { 
    collection, 
    addDoc, 
    query, 
    orderBy, 
    onSnapshot, 
    Timestamp,
    deleteDoc,
    doc,
    updateDoc,
    where,
    getDocs
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// ============================================
// GLOBAL VARIABLES
// ============================================
let currentUsername = localStorage.getItem('studysync_username') || 'Guest';
let selectedMood = '✅';
let allLogs = []; // Store all logs for calculations
let weeklyChart = null; // Chart.js instance

// ============================================
// INITIALIZE APP ON PAGE LOAD
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ StudySync Initialized!');
    
    // Set up UI
    updateGreeting();
    updateCurrentDate();
    setupEventListeners();
    
    // Ask for username if not set
    if (currentUsername === 'Guest') {
        setTimeout(() => {
            const name = prompt('Welcome to StudySync! 👋\n\nWhat\'s your name?');
            if (name && name.trim()) {
                currentUsername = name.trim();
                localStorage.setItem('studysync_username', currentUsername);
                updateUserDisplay();
            }
        }, 500);
    }
    
    updateUserDisplay();
    
    // Start listening to Firebase real-time updates
    listenToStudyLogs();
});

// ============================================
// UPDATE GREETING BASED ON TIME OF DAY
// ============================================
function updateGreeting() {
    const hour = new Date().getHours();
    let greeting = 'Good morning';
    
    if (hour >= 12 && hour < 17) {
        greeting = 'Good afternoon';
    } else if (hour >= 17) {
        greeting = 'Good evening';
    }
    
    document.getElementById('greeting').textContent = `${greeting}, ${currentUsername}!`;
}

// ============================================
// UPDATE CURRENT DATE DISPLAY
// ============================================
function updateCurrentDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const dateString = new Date().toLocaleDateString('en-US', options);
    document.getElementById('currentDate').textContent = dateString;
}

// ============================================
// UPDATE USER DISPLAY IN SIDEBAR
// ============================================
function updateUserDisplay() {
    document.getElementById('currentUser').textContent = currentUsername;
    document.getElementById('greeting').textContent = document.getElementById('greeting').textContent.replace(/,.*!/, `, ${currentUsername}!`);
}

// ============================================
// SETUP ALL EVENT LISTENERS
// ============================================
function setupEventListeners() {
    // Modal controls
    const addLogBtn = document.getElementById('addLogBtn');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const modalOverlay = document.getElementById('modalOverlay');
    const modal = document.getElementById('addLogModal');
    
    addLogBtn.addEventListener('click', openModal);
    closeModalBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', closeModal);
    
    // Form submission
    const studyLogForm = document.getElementById('studyLogForm');
    studyLogForm.addEventListener('submit', handleFormSubmit);
    
    // Mood picker
    const moodButtons = document.querySelectorAll('.mood-btn');
    moodButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            moodButtons.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            selectedMood = btn.dataset.mood;
            document.getElementById('mood').value = selectedMood;
        });
    });
    
    // Set default mood as selected
    document.querySelector('.mood-btn[data-mood="✅"]').classList.add('selected');
    
    // Navigation
    const navLinks = document.querySelectorAll('.nav-links li');
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            const page = link.dataset.page;
            switchPage(page);
            
            // Update active state
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });

    // Edit modal controls
    const closeEditModalBtn = document.getElementById('closeEditModalBtn');
    const editModalOverlay = document.getElementById('editModalOverlay');
    const editLogForm = document.getElementById('editLogForm');
    
    closeEditModalBtn.addEventListener('click', closeEditModal);
    editModalOverlay.addEventListener('click', closeEditModal);
    editLogForm.addEventListener('submit', handleEditFormSubmit);
    
    // Edit mood picker
    const editMoodButtons = document.querySelectorAll('.edit-mood-btn');
    editMoodButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            editMoodButtons.forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            editingMood = btn.dataset.mood;
            document.getElementById('editMood').value = editingMood;
        });
    });

    // Chart toggle buttons
    const chartButtons = document.querySelectorAll('.chart-btn');
    chartButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            chartButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            const chartType = btn.dataset.chart;
            updateWeeklyChart(chartType);
        });
    });
}

// ============================================
// MODAL FUNCTIONS
// ============================================
function openModal() {
    const modal = document.getElementById('addLogModal');
    modal.classList.add('active');
    
    // Pre-fill username
    document.getElementById('userName').value = currentUsername;
}

function closeModal() {
    const modal = document.getElementById('addLogModal');
    modal.classList.remove('active');
    
    // Reset form
    document.getElementById('studyLogForm').reset();
    document.querySelector('.mood-btn[data-mood="✅"]').classList.add('selected');
}

// ============================================
// HANDLE FORM SUBMISSION
// ============================================
async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Get form values
    const userName = document.getElementById('userName').value.trim();
    const topic = document.getElementById('topic').value.trim();
    const learned = document.getElementById('learned').value.trim();
    const timeSpent = parseInt(document.getElementById('timeSpent').value);
    const mood = selectedMood;
    const resources = document.getElementById('resources').value.trim();
    
    // Update current username if changed
    if (userName !== currentUsername) {
        currentUsername = userName;
        localStorage.setItem('studysync_username', userName);
        updateUserDisplay();
    }
    
    // Prepare data for Firestore
    const logData = {
        userName: userName,
        topic: topic,
        learned: learned,
        timeSpent: timeSpent,
        mood: mood,
        resources: resources,
        timestamp: Timestamp.now(),
        date: new Date().toISOString().split('T')[0] // YYYY-MM-DD format
    };
    
    try {
        // Add to Firestore
        await addDoc(collection(db, 'studyLogs'), logData);
        
        console.log('✅ Study log added successfully!');
        
        // Show success feedback
        alert('🎉 Study log added successfully!');
        
        // Close modal and reset form
        closeModal();
        
    } catch (error) {
        console.error('❌ Error adding study log:', error);
        alert('❌ Error adding study log. Please try again.');
    }
}

// ============================================
// LISTEN TO REAL-TIME FIRESTORE UPDATES
// ============================================
function listenToStudyLogs() {
    const logsRef = collection(db, 'studyLogs');
    const q = query(logsRef, orderBy('timestamp', 'desc'));
    
    // Real-time listener
    onSnapshot(q, (snapshot) => {
        allLogs = [];
        
        snapshot.forEach((doc) => {
            allLogs.push({
                id: doc.id,
                ...doc.data()
            });
        });
        
        console.log(`📊 Loaded ${allLogs.length} study logs`);
        
        // Update all UI components
        updateDashboardStats();
        updateActivityFeed();
        updateLeaderboard();
        updateMyLogs();
        updateGroupLogs();
        updateWeeklyChart();
    });
}

// ============================================
// UPDATE DASHBOARD STATISTICS
// ============================================
function updateDashboardStats() {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    
    // Get start of current week (Sunday)
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    // Calculate stats
    let totalHoursWeek = 0;
    let entriesToday = 0;
    const uniqueUsers = new Set();
    
    allLogs.forEach(log => {
        const logDate = new Date(log.timestamp.toDate());
        
        // This week's hours
        if (logDate >= startOfWeek) {
            totalHoursWeek += log.timeSpent;
        }
        
        // Today's entries
        if (log.date === today) {
            entriesToday++;
        }
        
        // Active members (this week)
        if (logDate >= startOfWeek) {
            uniqueUsers.add(log.userName);
        }
    });
    
    // Convert minutes to hours
    const hoursWeek = (totalHoursWeek / 60).toFixed(1);
    
    // Calculate longest streak (simplified - just showing days with activity)
    const longestStreak = calculateLongestStreak();
    
    // Update UI
    document.getElementById('totalHoursWeek').textContent = hoursWeek;
    document.getElementById('totalEntriesToday').textContent = entriesToday;
    document.getElementById('activeMembers').textContent = uniqueUsers.size;
    document.getElementById('longestStreak').textContent = longestStreak;
    
    // Update progress bar
    const goalHours = 20;
    const progressPercent = Math.min((hoursWeek / goalHours) * 100, 100);
    document.getElementById('goalProgress').style.width = `${progressPercent}%`;
    document.getElementById('goalPercent').textContent = `${Math.round(progressPercent)}%`;
}

// ============================================
// CALCULATE LONGEST STREAK
// ============================================
function calculateLongestStreak() {
    if (allLogs.length === 0) return 0;
    
    // Get unique dates
    const dates = [...new Set(allLogs.map(log => log.date))].sort();
    
    let longestStreak = 1;
    let currentStreak = 1;
    
    for (let i = 1; i < dates.length; i++) {
        const prevDate = new Date(dates[i - 1]);
        const currDate = new Date(dates[i]);
        
        const diffTime = currDate - prevDate;
        const diffDays = diffTime / (1000 * 60 * 60 * 24);
        
        if (diffDays === 1) {
            currentStreak++;
            longestStreak = Math.max(longestStreak, currentStreak);
        } else {
            currentStreak = 1;
        }
    }
    
    return longestStreak;
}

// ============================================
// UPDATE ACTIVITY FEED
// ============================================
function updateActivityFeed() {
    const activityFeed = document.getElementById('activityFeed');
    
    if (allLogs.length === 0) {
        activityFeed.innerHTML = '<p class="loading-text">No activity yet. Add your first study log! 🚀</p>';
        return;
    }
    
    // Show last 5 activities
    const recentLogs = allLogs.slice(0, 5);
    
    activityFeed.innerHTML = recentLogs.map(log => `
        <div class="activity-item">
            <div class="activity-header">
                <span class="activity-user">${log.userName}</span>
                <span class="activity-time">${formatTimeAgo(log.timestamp.toDate())}</span>
            </div>
            <div class="activity-topic">${log.mood} ${log.topic}</div>
            <div class="activity-details">Studied for ${log.timeSpent} minutes</div>
        </div>
    `).join('');
}

// ============================================
// FORMAT TIME AGO
// ============================================
function formatTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
}

// ============================================
// UPDATE LEADERBOARD
// ============================================
function updateLeaderboard() {
    const leaderboard = document.getElementById('leaderboard');
    
    if (allLogs.length === 0) {
        leaderboard.innerHTML = '<p class="loading-text">No data yet. Start studying! 📚</p>';
        return;
    }
    
    // Get current week data
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    
    // Calculate total time per user this week
    const userStats = {};
    
    allLogs.forEach(log => {
        const logDate = new Date(log.timestamp.toDate());
        if (logDate >= startOfWeek) {
            if (!userStats[log.userName]) {
                userStats[log.userName] = 0;
            }
            userStats[log.userName] += log.timeSpent;
        }
    });
    
    // Convert to array and sort
    const sortedUsers = Object.entries(userStats)
        .map(([name, minutes]) => ({ name, minutes }))
        .sort((a, b) => b.minutes - a.minutes)
        .slice(0, 3); // Top 3
    
    if (sortedUsers.length === 0) {
        leaderboard.innerHTML = '<p class="loading-text">No activity this week yet! 🏆</p>';
        return;
    }
    
    const badges = ['🥇', '🥈', '🥉'];
    const rankClasses = ['gold', 'silver', 'bronze'];
    
    leaderboard.innerHTML = sortedUsers.map((user, index) => `
        <div class="leaderboard-item">
            <div class="rank ${rankClasses[index]}">${index + 1}</div>
            <div class="leaderboard-info">
                <div class="leaderboard-name">${user.name}</div>
                <div class="leaderboard-hours">${(user.minutes / 60).toFixed(1)} hours this week</div>
            </div>
            <div class="leaderboard-badge">${badges[index]}</div>
        </div>
    `).join('');
}

// ============================================
// UPDATE MY LOGS PAGE
// ============================================
function updateMyLogs() {
    const container = document.getElementById('myLogsContainer');
    
    const myLogs = allLogs.filter(log => log.userName === currentUsername);
    
    if (myLogs.length === 0) {
        container.innerHTML = '<p class="loading-text">You haven\'t added any logs yet. Start studying! 📝</p>';
        return;
    }
    
    container.innerHTML = myLogs.map(log => `
        <div class="log-card">
            <div class="log-header">
                <div class="log-title">${log.mood} ${log.topic}</div>
            </div>
            <div class="log-meta">
                <span>⏱️ ${log.timeSpent} minutes</span>
                <span>📅 ${new Date(log.timestamp.toDate()).toLocaleDateString()}</span>
            </div>
            <div class="log-content">${log.learned}</div>
            <div class="log-footer">
                <div class="log-tags">
                    ${log.resources ? `<span class="tag">🔗 ${log.resources}</span>` : ''}
                </div>
                <button class="btn-delete" onclick="deleteLog('${log.id}')">🗑️ Delete</button>
            </div>
        </div>
        
    `).join('');
}
// ============================================
// UPDATE GROUP LOGS PAGE WITH FILTER
// ============================================
function updateGroupLogs() {
    const container = document.getElementById('groupLogsContainer');
    const filterSelect = document.getElementById('userFilter');
    
    if (allLogs.length === 0) {
        container.innerHTML = '<p class="loading-text">No group activity yet. Be the first to add a log! 🚀</p>';
        return;
    }
    
    // Update filter dropdown with unique users
    const uniqueUsers = [...new Set(allLogs.map(log => log.userName))];
    const currentFilter = filterSelect.value;
    
    filterSelect.innerHTML = '<option value="all">All Members</option>' + 
        uniqueUsers.map(user => `<option value="${user}">${user}</option>`).join('');
    
    // Restore previous filter selection
    if (currentFilter) {
        filterSelect.value = currentFilter;
    }
    
    // Filter logs based on selection
    const selectedUser = filterSelect.value;
    const filteredLogs = selectedUser === 'all' 
        ? allLogs 
        : allLogs.filter(log => log.userName === selectedUser);
    
    if (filteredLogs.length === 0) {
        container.innerHTML = '<p class="loading-text">No logs found for this filter.</p>';
        return;
    }
    
    container.innerHTML = filteredLogs.map(log => `
        <div class="log-card">
            <div class="log-header">
                <div class="log-title">${log.mood} ${log.topic}</div>
            </div>
            <div class="log-meta">
                <span>👤 ${log.userName}</span>
                <span>⏱️ ${log.timeSpent} minutes</span>
                <span>📅 ${new Date(log.timestamp.toDate()).toLocaleDateString()}</span>
            </div>
            <div class="log-content">${log.learned}</div>
            <div class="log-footer">
                <div class="log-tags">
                    ${log.resources ? `<span class="tag">🔗 ${log.resources}</span>` : ''}
                </div>
            </div>
        </div>
    `).join('');
}
// ============================================
// DELETE LOG FUNCTION
// ============================================
window.deleteLog = async function(logId) {
    if (!confirm('Are you sure you want to delete this log?')) {
        return;
    }
    
    try {
        await deleteDoc(doc(db, 'studyLogs', logId));
        console.log('✅ Log deleted successfully');
    } catch (error) {
        console.error('❌ Error deleting log:', error);
        alert('Error deleting log. Please try again.');
    }
}

// ============================================
// EDIT LOG MODAL FUNCTIONS
// ============================================
let editingMood = '✅';

function openEditModal(logId) {
    const log = allLogs.find(l => l.id === logId);
    if (!log) return;
    
    // Fill form with existing data
    document.getElementById('editLogId').value = logId;
    document.getElementById('editTopic').value = log.topic;
    document.getElementById('editLearned').value = log.learned;
    document.getElementById('editTimeSpent').value = log.timeSpent;
    document.getElementById('editResources').value = log.resources || '';
    document.getElementById('editMood').value = log.mood;
    editingMood = log.mood;
    
    // Select the mood button
    document.querySelectorAll('.edit-mood-btn').forEach(btn => {
        btn.classList.remove('selected');
        if (btn.dataset.mood === log.mood) {
            btn.classList.add('selected');
        }
    });
    
    // Show modal
    document.getElementById('editLogModal').classList.add('active');
}

function closeEditModal() {
    document.getElementById('editLogModal').classList.remove('active');
    document.getElementById('editLogForm').reset();
}

// Make these functions globally accessible
window.openEditModal = openEditModal;

// ============================================
// HANDLE EDIT FORM SUBMISSION
// ============================================
async function handleEditFormSubmit(e) {
    e.preventDefault();
    
    const logId = document.getElementById('editLogId').value;
    const topic = document.getElementById('editTopic').value.trim();
    const learned = document.getElementById('editLearned').value.trim();
    const timeSpent = parseInt(document.getElementById('editTimeSpent').value);
    const mood = editingMood;
    const resources = document.getElementById('editResources').value.trim();
    
    try {
        // Update in Firestore
        await updateDoc(doc(db, 'studyLogs', logId), {
            topic: topic,
            learned: learned,
            timeSpent: timeSpent,
            mood: mood,
            resources: resources
        });
        
        console.log('✅ Study log updated successfully!');
        alert('✅ Study log updated!');
        
        closeEditModal();
        
    } catch (error) {
        console.error('❌ Error updating study log:', error);
        alert('❌ Error updating study log. Please try again.');
    }
}

// ============================================
// UPDATE WEEKLY CHART (Chart.js)
// ============================================
function updateWeeklyChart() {
    const ctx = document.getElementById('weeklyChart');
    
    // Get data for last 7 days
    const last7Days = [];
    const hoursPerDay = [];
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateString = date.toISOString().split('T')[0];
        
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        last7Days.push(dayName);
        
        // Calculate hours for this day
        const dayLogs = allLogs.filter(log => log.date === dateString);
        const totalMinutes = dayLogs.reduce((sum, log) => sum + log.timeSpent, 0);
        hoursPerDay.push((totalMinutes / 60).toFixed(1));
    }
    
    // Destroy existing chart if it exists
    if (weeklyChart) {
        weeklyChart.destroy();
    }
    
    // Create new chart
    weeklyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: last7Days,
            datasets: [{
                label: 'Study Hours',
                data: hoursPerDay,
                backgroundColor: 'rgba(34, 211, 238, 0.5)',
                borderColor: 'rgba(34, 211, 238, 1)',
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: '#94a3b8'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)'
                    }
                },
                x: {
                    ticks: {
                        color: '#94a3b8'
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// ============================================
// PAGE SWITCHING
// ============================================
function switchPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // Show selected page
    const targetPage = document.getElementById(`${pageName}-page`);
    if (targetPage) {
        targetPage.classList.add('active');
    }
}

console.log('🎓 StudySync loaded successfully!');