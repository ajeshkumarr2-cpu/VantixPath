// ==========================================================
// PUBLIC CAREERS PORTAL - CANDIDATE ENGAGEMENT LOGIC
// ==========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, onValue, push, set } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Your exact VantixPath Firebase Config mapped from google-services.json
const firebaseConfig = {
  apiKey: "AIzaSyDa1SHuUG4iADyqR6FS7JbGFTz91sIqC1s",
  authDomain: "vantix-path.firebaseapp.com",
  databaseURL: "https://vantix-path-default-rtdb.firebaseio.com/",
  projectId: "vantix-path",
  storageBucket: "vantix-path.firebasestorage.app",
  messagingSenderId: "783796722495",
  appId: "1:783796722495:android:88e9d420cebef8d3c8918a"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const jobsRef = ref(db, "jobs");
const applicationsRef = ref(db, "jobApplications");

// Element Selections
const jobsListContainer = document.getElementById("jobsListContainer");
const jobDetailContainer = document.getElementById("jobDetailContainer");
const keywordSearch = document.getElementById("keywordSearch");
const locationSearch = document.getElementById("locationSearch");
const btnSearchJobs = document.getElementById("btnSearchJobs");
const filterChips = document.querySelectorAll(".chip");
const toastContainer = document.getElementById("toastContainer");
const navAuthSection = document.getElementById("navAuthSection");

// Application Modal Elements
const applyModal = document.getElementById("applyModal");
const applyForm = document.getElementById("applyForm");
const applyJobTitle = document.getElementById("applyJobTitle");
const applyCompanyMeta = document.getElementById("applyCompanyMeta");
const btnCloseApplyModal = document.getElementById("btnCloseApplyModal");
const btnCancelApply = document.getElementById("btnCancelApply");

// Local Caches
let globalJobsList = {};
let selectedJobKey = null;
let currentFilterType = "All";

// ==========================================
// TOAST NOTIFICATIONS
// ==========================================
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerText = message;
  toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "slideIn 0.3s reverse forwards";
    toast.addEventListener("animationend", () => toast.remove());
  }, 4000);
}

// ==========================================
// FIREBASE REAL-TIME SYNC
// ==========================================
onValue(jobsRef, (snapshot) => {
  globalJobsList = snapshot.val() || {};
  renderJobsList();
}, (error) => {
  console.error("Firebase connection failed: ", error);
  jobsListContainer.innerHTML = `<div class="loading-state"><p style="color:var(--color-rose);">Unable to synchronize jobs list: ${error.message}</p></div>`;
});

// ==========================================
// RENDERING DUAL-PANE LIST
// ==========================================
function renderJobsList() {
  jobsListContainer.innerHTML = "";

  const keywordQuery = keywordSearch.value.toLowerCase().trim();
  const locationQuery = locationSearch.value.toLowerCase().trim();
  const keys = Object.keys(globalJobsList);

  if (keys.length === 0) {
    jobsListContainer.innerHTML = `<div class="loading-state"><p>No open positions found at this time.</p></div>`;
    renderEmptyDetailState();
    return;
  }

  let visibleCount = 0;
  let firstKey = null;

  // Render cards newest first
  keys.reverse().forEach(key => {
    const job = globalJobsList[key];
    const title = job.title || "Untitled Role";
    const company = job.company || "Unknown Company";
    const location = job.location || "Not Provided";
    const salary = job.salary || "Not Disclosed";
    const tag = job.tag || "Full-time";
    const timestamp = job.createdAtMillis || Date.now();
    const daysAgo = getRelativeDaysString(timestamp);

    // 1. Keyword search filter (title + company)
    if (keywordQuery && !title.toLowerCase().includes(keywordQuery) && !company.toLowerCase().includes(keywordQuery)) {
      return;
    }

    // 2. Location search filter
    if (locationQuery && !location.toLowerCase().includes(locationQuery)) {
      return;
    }

    // 3. Quick chip filter
    if (currentFilterType !== "All" && tag !== currentFilterType) {
      return;
    }

    visibleCount++;
    if (!firstKey) firstKey = key;

    const card = document.createElement("div");
    card.className = `job-card ${selectedJobKey === key ? 'active' : ''}`;
    card.setAttribute("data-key", key);
    card.innerHTML = `
      <h3>${title}</h3>
      <div class="job-card-company">${company}</div>
      <div class="job-card-meta">
        <span>📍 ${location}</span>
        <span>💰 ${salary.split('/')[0].trim()}</span>
      </div>
      <div class="job-card-tags">
        <span class="tag-badge badge-${tag.toLowerCase().replace('-', '')}">${tag}</span>
        <span class="job-card-date">${daysAgo}</span>
      </div>
    `;
    jobsListContainer.appendChild(card);
  });

  if (visibleCount === 0) {
    jobsListContainer.innerHTML = `<div class="loading-state"><p>No jobs match your search filters.</p></div>`;
    renderEmptyDetailState();
    return;
  }

  // Card click bindings
  document.querySelectorAll(".job-card").forEach(card => {
    card.addEventListener("click", () => {
      const key = card.getAttribute("data-key");
      selectJob(key);
    });
  });

  // Default to selecting first job if nothing is selected or if selected job was deleted
  if (!selectedJobKey || !globalJobsList[selectedJobKey]) {
    selectJob(firstKey);
  } else {
    // Keep selection highlights aligned
    selectJob(selectedJobKey);
  }
}

// Helper to determine posted dates
function getRelativeDaysString(timestamp) {
  const diff = Date.now() - timestamp;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted 1 day ago";
  return `Posted ${days} days ago`;
}

// ==========================================
// RENDERING DUAL-PANE PREVIEW
// ==========================================
function selectJob(key) {
  selectedJobKey = key;

  // Toggle active CSS classes on cards
  document.querySelectorAll(".job-card").forEach(card => {
    if (card.getAttribute("data-key") === key) {
      card.classList.add("active");
    } else {
      card.classList.remove("active");
    }
  });

  const job = globalJobsList[key];
  if (!job) {
    renderEmptyDetailState();
    return;
  }

  const title = job.title || "Untitled Role";
  const company = job.company || "Unknown Company";
  const location = job.location || "Not Provided";
  const salary = job.salary || "Not Disclosed";
  const tag = job.tag || "Full-time";
  const description = job.description || "No description provided.";
  const timestamp = job.createdAtMillis || Date.now();
  const dateFormatted = new Date(timestamp).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

  jobDetailContainer.innerHTML = `
    <div class="detail-header">
      <h2>${title}</h2>
      <div class="detail-company">${company}</div>
      <div class="detail-meta-grid">
        <div class="detail-meta-item">
          <label>Location</label>
          <span>📍 ${location}</span>
        </div>
        <div class="detail-meta-item">
          <label>Salary Range</label>
          <span>💰 ${salary}</span>
        </div>
        <div class="detail-meta-item">
          <label>Role Type</label>
          <span>🏷️ ${tag}</span>
        </div>
      </div>
      <div class="detail-actions">
        <button class="btn btn-apply" id="btnTriggerApply">Apply Now</button>
      </div>
    </div>
    <div class="detail-body">
      <h3>Job Description</h3>
      <p>${description}</p>
    </div>
  `;

  // Bind apply action
  document.getElementById("btnTriggerApply").addEventListener("click", () => {
    openApplyModal(key, job);
  });
}

function renderEmptyDetailState() {
  selectedJobKey = null;
  jobDetailContainer.innerHTML = `
    <div class="empty-state">
      <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
      <h3>Select a position to view details</h3>
      <p>Choose an active vacancy from the list on the left to read full requirements and submit an application instantly.</p>
    </div>
  `;
}

// ==========================================
// SEARCH & FILTER INPUT HANDLERS
// ==========================================
btnSearchJobs.addEventListener("click", renderJobsList);
keywordSearch.addEventListener("keypress", (e) => { if (e.key === "Enter") renderJobsList(); });
locationSearch.addEventListener("keypress", (e) => { if (e.key === "Enter") renderJobsList(); });

filterChips.forEach(chip => {
  chip.addEventListener("click", () => {
    filterChips.forEach(c => c.classList.remove("active"));
    chip.classList.add("active");
    currentFilterType = chip.getAttribute("data-type");
    renderJobsList();
  });
});

// ==========================================
// RECRUITER APPLY NOW MODAL ENGINE
// ==========================================
function openApplyModal(key, job) {
  applyJobTitle.innerText = `Apply for ${job.title || 'Role'}`;
  applyCompanyMeta.innerText = `at ${job.company || 'Company'} • ${job.location || ''}`;

  document.getElementById("applyJobId").value = key;
  document.getElementById("applyJobName").value = job.title || "";
  document.getElementById("applyCompanyName").value = job.company || "";
  document.getElementById("applyLocation").value = job.location || "";
  document.getElementById("applyJobType").value = job.tag || "Full-time";
  document.getElementById("applySalary").value = job.salary || "";

  // Auto-populate logged-in candidate details from Firebase dynamic profile
  const currentUser = auth.currentUser;
  if (currentUser) {
    document.getElementById("applicantEmail").value = currentUser.email;
    const userProfileRef = ref(db, `users/${currentUser.uid}/profile`);
    onValue(userProfileRef, (snapshot) => {
      const profile = snapshot.val() || {};
      document.getElementById("applicantName").value = profile.name || "";
      document.getElementById("applicantPhone").value = profile.phone || "";
      document.getElementById("applicantPortfolio").value = profile.portfolio || "";
    }, { onlyOnce: true });
  }

  applyModal.classList.add("active");
}

function closeApplyModal() {
  applyModal.classList.remove("active");
  applyForm.reset();
}

btnCloseApplyModal.addEventListener("click", closeApplyModal);
btnCancelApply.addEventListener("click", closeApplyModal);

// Form Submit application push
applyForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const jobId = document.getElementById("applyJobId").value;
  const jobTitle = document.getElementById("applyJobName").value;
  const company = document.getElementById("applyCompanyName").value;
  const location = document.getElementById("applyLocation").value;
  const jobType = document.getElementById("applyJobType").value;
  const salary = document.getElementById("applySalary").value;

  const applicantName = document.getElementById("applicantName").value.trim();
  const applicantEmail = document.getElementById("applicantEmail").value.trim();
  const applicantPhone = document.getElementById("applicantPhone").value.trim();
  const portfolioUrl = document.getElementById("applicantPortfolio").value.trim();
  const coverLetter = document.getElementById("applicantCoverLetter").value.trim();

  // Web applicants do not have a dedicated Auth UID, so we assign a generated web Uid prefix
  const webApplicantUid = "web_" + Math.random().toString(36).substring(2, 11);

  const payload = {
    jobId: jobId,
    jobTitle: jobTitle,
    company: company,
    location: location,
    jobType: jobType,
    salary: salary,
    applicantName: applicantName,
    applicantEmail: applicantEmail,
    applicantPhone: applicantPhone,
    portfolioUrl: portfolioUrl,
    coverLetter: coverLetter,
    applicantUid: webApplicantUid,
    submittedAt: Date.now()
  };

  const newAppRef = push(applicationsRef);
  set(newAppRef, payload)
    .then(() => {
      closeApplyModal();
      showToast("Application submitted successfully! Recruiter will review your profile shortly.");
    })
    .catch((error) => {
      alert("Failed to submit application: " + error.message);
    });
});

// ==========================================
// USER AUTH SESSION MANAGEMENT (CLIENT SIGN-OUT)
// ==========================================
onAuthStateChanged(auth, (user) => {
  if (!navAuthSection) return;
  navAuthSection.innerHTML = "";

  if (user) {
    // A user is signed in! Let's pull their name from /users/{uid}/profile or fallback to email initials
    const userProfileRef = ref(db, `users/${user.uid}/profile`);
    onValue(userProfileRef, (snapshot) => {
      const profile = snapshot.val() || {};
      const displayName = profile.name || user.email.split("@")[0];
      const initials = displayName.charAt(0).toUpperCase();

      navAuthSection.innerHTML = `
        <div class="user-greeting-widget">
          <div class="user-avatar-mini" title="${user.email}">${initials}</div>
          <span class="user-greeting-text">Welcome, <strong>${displayName}</strong></span>
        </div>
        ${user.email === "ajeshkumar.r2@gmail.com" ? `
          <a href="admin.html" class="nav-link btn-admin" style="margin-right: 12px;">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            Admin Panel
          </a>
        ` : ''}
        <button class="nav-link btn-signout" id="btnClientSignOut">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          Sign Out
        </button>
      `;

      // Bind dynamic sign out trigger
      const btnClientSignOut = document.getElementById("btnClientSignOut");
      if (btnClientSignOut) {
        btnClientSignOut.addEventListener("click", () => {
          signOut(auth).then(() => {
            showToast("Signed out successfully.");
          }).catch((err) => {
            showToast("Sign out failed: " + err.message);
          });
        });
      }
    }, { onlyOnce: true });
  } else {
    // Anonymous/Logged out state
    navAuthSection.innerHTML = `
      <a href="login.html" class="nav-link btn-login" style="margin-right: 12px; background: transparent; border: 1px solid rgba(255,255,255,0.1); color: var(--color-text-muted);">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        Sign In
      </a>
      <a href="admin.html" class="nav-link btn-admin">
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        Recruiter Portal
      </a>
    `;
  }
});
