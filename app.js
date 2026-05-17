// ==========================================================
// PORTAL RECRUITMENT LOGIC & FIREBASE DIRECT BINDING
// ==========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, onValue, push, set, remove, update, get } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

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

// Initialize Firebase App & Database References
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);

// Authentication Guard Checking & Admin Email Restriction
onAuthStateChanged(auth, (user) => {
  if (!user) {
    // Redirect to login page if unauthorized
    window.location.href = "login.html";
  } else if (user.email !== "ajeshkumar.r2@gmail.com") {
    // Other than admin users, redirect to candidate careers board (client page) directly
    window.location.href = "index.html";
  } else {
    // Populate user profile info in the sidebar footer
    const avatar = document.querySelector(".user-profile .user-avatar");
    const name = document.querySelector(".user-profile .user-info h4");
    const email = document.querySelector(".user-profile .user-info span");
    if (avatar) avatar.innerText = user.email.charAt(0).toUpperCase();
    if (name) name.innerText = user.displayName || "Admin Recruiter";
    if (email) email.innerText = user.email;
  }
});

const jobsRef = ref(db, "jobs");
const applicationsRef = ref(db, "jobApplications");
const usersRef = ref(db, "users");

// Elements Selection
const menuButtons = document.querySelectorAll(".menu-item");
const contentSections = document.querySelectorAll(".content-section");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const toastContainer = document.getElementById("toastContainer");

// Modal Controls
const jobModal = document.getElementById("jobModal");
const jobForm = document.getElementById("jobForm");
const modalTitle = document.getElementById("modalTitle");
const editJobKeyInput = document.getElementById("editJobKey");
const btnSubmitModal = document.getElementById("btnSubmitModal");

// Input Controls
const jobSearchInput = document.getElementById("jobSearchInput");
const applicantSearchInput = document.getElementById("applicantSearchInput");
const rolesSearchInput = document.getElementById("rolesSearchInput");

// Metric Counters
const metricJobsCount = document.getElementById("metric-jobs-count");
const metricApplicantsCount = document.getElementById("metric-applicants-count");
const metricSyncStatus = document.getElementById("metric-sync-status");

// Global Data Caches
let globalJobsList = {};
let globalApplicantsList = {};
let globalUsersList = {};

// ==========================================
// TOAST SYSTEM
// ==========================================
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;
  toastContainer.appendChild(toast);

  // Animate Out
  setTimeout(() => {
    toast.style.animation = "slideIn 0.3s reverse forwards";
    toast.addEventListener("animationend", () => toast.remove());
  }, 3500);
}

// ==========================================
// TAB VIEWPORT NAVIGATION
// ==========================================
menuButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    // Reset Actives
    menuButtons.forEach(b => b.classList.remove("active"));
    contentSections.forEach(s => s.classList.remove("active"));

    // Add Actives
    btn.classList.add("active");
    const target = btn.getAttribute("data-target");
    document.getElementById(`section-${target}`).classList.add("active");

    // Header Updates
    if (target === "dashboard") {
      pageTitle.innerText = "Overview";
      pageSubtitle.innerText = "Recruiting health and application metrics at a glance";
    } else if (target === "jobs") {
      pageTitle.innerText = "Jobs Manager";
      pageSubtitle.innerText = "Add, edit, or archive active job roles on VantixPath App";
    } else if (target === "applicants") {
      pageTitle.innerText = "Applicants Tracker";
      pageSubtitle.innerText = "Browse candidates and view submitted PDF portfolios";
    } else if (target === "roles") {
      pageTitle.innerText = "Users & Roles";
      pageSubtitle.innerText = "Corporate directory of system administrators and client accounts";
    }
  });
});

// Shortcut buttons
document.getElementById("btnViewAllApplicants").addEventListener("click", () => {
  document.querySelector('.menu-item[data-target="applicants"]').click();
});

// ==========================================
// DYNAMIC FIREBASE REALTIME LISTENING
// ==========================================

// 1. Sync Jobs
onValue(jobsRef, (snapshot) => {
  globalJobsList = snapshot.val() || {};
  const jobCount = Object.keys(globalJobsList).length;
  metricJobsCount.innerText = jobCount;
  renderJobsTable();
  renderApplicantsTables(); // Triggers reload for application titles mapping
}, (error) => {
  metricSyncStatus.innerText = "Connection Stalled";
  metricSyncStatus.style.color = "var(--color-rose)";
  showToast("Firebase database sync error: " + error.message, "error");
});

// 2. Sync Applications
onValue(applicationsRef, (snapshot) => {
  globalApplicantsList = snapshot.val() || {};
  const appCount = Object.keys(globalApplicantsList).length;
  metricApplicantsCount.innerText = appCount;
  renderApplicantsTables();
}, (error) => {
  showToast("Firebase database sync error: " + error.message, "error");
});

// 3. Sync Users & Roles
onValue(usersRef, (snapshot) => {
  globalUsersList = snapshot.val() || {};
  renderRolesTable();
}, (error) => {
  showToast("Firebase database sync error: " + error.message, "error");
});

// ==========================================
// JOBS RENDERING SYSTEM
// ==========================================
function renderJobsTable() {
  const tbody = document.getElementById("jobsListTable");
  tbody.innerHTML = "";

  const searchQuery = jobSearchInput.value.toLowerCase().trim();
  const keys = Object.keys(globalJobsList);

  if (keys.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="td-loading">No active jobs found. Post a job to start receiving applications!</td></tr>`;
    return;
  }

  let visibleCount = 0;
  keys.reverse().forEach(key => {
    const job = globalJobsList[key];
    const title = job.title || "Untitled Role";
    const company = job.company || "Unknown Company";
    const location = job.location || "Not Provided";
    const salary = job.salary || "Not Disclosed";
    const tag = job.tag || "Full-time";
    const timestamp = job.createdAtMillis || Date.now();
    const dateFormatted = new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

    // Filter Logic
    if (searchQuery && !title.toLowerCase().includes(searchQuery) && !company.toLowerCase().includes(searchQuery)) {
      return;
    }

    visibleCount++;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td style="font-weight: 600; color: white;">${title}</td>
      <td>${company}</td>
      <td>${location}</td>
      <td>${salary}</td>
      <td>
        <span class="badge badge-${tag.toLowerCase().replace('-', '')}">${tag}</span>
      </td>
      <td style="color: var(--color-text-muted);">${dateFormatted}</td>
      <td>
        <div class="action-links">
          <button class="action-btn btn-edit" data-key="${key}">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z"/></svg>
          </button>
          <button class="action-btn btn-delete" data-key="${key}">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
          </button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  if (visibleCount === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="td-loading">No jobs match your search criteria.</td></tr>`;
  }

  // Register Event Listeners
  document.querySelectorAll(".btn-edit").forEach(btn => {
    btn.addEventListener("click", () => openEditModal(btn.getAttribute("data-key")));
  });

  document.querySelectorAll(".btn-delete").forEach(btn => {
    btn.addEventListener("click", () => deleteJob(btn.getAttribute("data-key")));
  });
}

// Live Job Filter Listener
jobSearchInput.addEventListener("input", renderJobsTable);

// ==========================================
// APPLICANTS RENDERING SYSTEM
// ==========================================
function renderApplicantsTables() {
  const recentBody = document.getElementById("recentApplicantsList");
  const mainBody = document.getElementById("applicantsListTable");

  recentBody.innerHTML = "";
  mainBody.innerHTML = "";

  const filterQuery = applicantSearchInput.value.toLowerCase().trim();
  const keys = Object.keys(globalApplicantsList);

  if (keys.length === 0) {
    const emptyRow = `<tr><td colspan="7" class="td-loading">No applications received yet. Realtime uploads from candidate apps will stream here!</td></tr>`;
    recentBody.innerHTML = emptyRow;
    mainBody.innerHTML = emptyRow;
    return;
  }

  let visibleMainCount = 0;
  let recentCount = 0;

  // Reverse list to show newest first
  keys.reverse().forEach(key => {
    const app = globalApplicantsList[key];
    const candidateName = app.applicantName || "Unknown Candidate";
    const email = app.applicantEmail || "Not Provided";
    const phone = app.applicantPhone || "Not Provided";
    const portfolio = app.portfolioUrl || "";
    const coverLetter = app.coverLetter || "No cover letter provided.";
    const roleTitle = app.jobTitle || "Job Listing";
    const company = app.company || "Company";
    const timestamp = app.submittedAt || Date.now();
    const dateFormatted = new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    const uid = app.applicantUid || "";

    // Search Filtering
    if (filterQuery &&
        !candidateName.toLowerCase().includes(filterQuery) &&
        !email.toLowerCase().includes(filterQuery) &&
        !roleTitle.toLowerCase().includes(filterQuery)) {
      return;
    }

    // Modern Elements
    const trMain = document.createElement("tr");
    trMain.innerHTML = `
      <td class="applicant-cell">
        <h4>${candidateName}</h4>
        <span>UID: ${uid.substring(0, 8)}...</span>
      </td>
      <td style="font-weight: 600; color: white;">${roleTitle}</td>
      <td>${company}</td>
      <td class="contact-info">
        <a href="mailto:${email}">${email}</a>
        <a href="tel:${phone}">${phone}</a>
      </td>
      <td class="cover-letter-cell" title="${coverLetter}">${coverLetter}</td>
      <td style="color: var(--color-text-muted);">${dateFormatted}</td>
      <td id="resume-col-${key}">
        <span style="font-size:12px; color:var(--color-text-muted);">Fetching resume...</span>
      </td>
    `;
    mainBody.appendChild(trMain);
    visibleMainCount++;

    // Add to Recent Grid if under 5 rows
    if (recentCount < 5) {
      const trRecent = document.createElement("tr");
      trRecent.innerHTML = `
        <td class="applicant-cell" style="font-weight: 600; color: white;">${candidateName}</td>
        <td>${roleTitle}</td>
        <td>${company}</td>
        <td class="contact-info">
          <a href="mailto:${email}">${email}</a>
        </td>
        <td style="color: var(--color-text-muted);">${dateFormatted.split(',')[0]}</td>
        <td id="resume-recent-${key}">
          <span style="font-size:11px; color:var(--color-text-muted);">Syncing...</span>
        </td>
      `;
      recentBody.appendChild(trRecent);
      recentCount++;
      
      // Async fetch PDF link for recent row
      fetchApplicantResume(uid, `resume-recent-${key}`, portfolio);
    }

    // Async fetch PDF link for main row
    fetchApplicantResume(uid, `resume-col-${key}`, portfolio);
  });

  if (visibleMainCount === 0) {
    mainBody.innerHTML = `<tr><td colspan="7" class="td-loading">No applicants found matching your query.</td></tr>`;
  }
}

// Applicant Search Listener
applicantSearchInput.addEventListener("input", renderApplicantsTables);

// ==========================================================
// ASYNC CANDIDATE RESUME RESOLVER (Pulls from /users/{uid}/profile)
// ==========================================================
async function fetchApplicantResume(uid, targetElementId, fallbackPortfolio) {
  const container = document.getElementById(targetElementId);
  if (!container) return;

  if (!uid) {
    container.innerHTML = `<span style="color:var(--color-rose); font-size:11px;">Anonymous</span>`;
    return;
  }

  try {
    const snapshot = await get(ref(db, `users/${uid}/profile`));
    if (snapshot.exists()) {
      const profile = snapshot.val();
      const resumeUrl = profile.resumeUrl;
      const resumeName = profile.resumeName || "Download Resume";

      if (resumeUrl) {
        container.innerHTML = `
          <a href="${resumeUrl}" target="_blank" class="btn-download">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            PDF Resume
          </a>
        `;
      } else if (fallbackPortfolio) {
        container.innerHTML = `
          <a href="${fallbackPortfolio}" target="_blank" class="btn-download" style="background-color: rgba(99, 102, 241, 0.15); color: #818cf8;">
            Portfolio
          </a>
        `;
      } else {
        container.innerHTML = `<span style="font-size:11px; color:var(--color-text-muted);">No Resume Uploaded</span>`;
      }
    } else {
      container.innerHTML = `<span style="font-size:11px; color:var(--color-text-muted);">Profile Incomplete</span>`;
    }
  } catch (error) {
    console.error("Error loading resume for applicant", uid, error);
    container.innerHTML = `<span style="color:var(--color-rose); font-size:11px;">Error</span>`;
  }
}

// ==========================================
// MODAL FORMS HANDLING (ADD & EDIT JOBS)
// ==========================================
const btnOpenPostModal = document.getElementById("btnOpenPostModal");
const btnCloseModal = document.getElementById("btnCloseModal");
const btnCancelModal = document.getElementById("btnCancelModal");

btnOpenPostModal.addEventListener("click", () => openPostModal());
btnCloseModal.addEventListener("click", () => closeModal());
btnCancelModal.addEventListener("click", () => closeModal());

function openPostModal() {
  modalTitle.innerText = "Post a New Job";
  btnSubmitModal.innerText = "Publish Job";
  editJobKeyInput.value = "";
  jobForm.reset();
  jobModal.classList.add("active");
}

function openEditModal(key) {
  const job = globalJobsList[key];
  if (!job) return;

  modalTitle.innerText = "Edit Job Details";
  btnSubmitModal.innerText = "Update Listing";
  editJobKeyInput.value = key;

  document.getElementById("jobTitle").value = job.title || "";
  document.getElementById("jobCompany").value = job.company || "";
  document.getElementById("jobLocation").value = job.location || "";
  document.getElementById("jobSalary").value = job.salary || "";
  document.getElementById("jobType").value = job.tag || "Full-time";
  document.getElementById("jobDescription").value = job.description || "";

  jobModal.classList.add("active");
}

function closeModal() {
  jobModal.classList.remove("active");
  jobForm.reset();
}

// Submit Form Handler
jobForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const key = editJobKeyInput.value;
  const title = document.getElementById("jobTitle").value.trim();
  const company = document.getElementById("jobCompany").value.trim();
  const location = document.getElementById("jobLocation").value.trim();
  const salary = document.getElementById("jobSalary").value.trim();
  const tag = document.getElementById("jobType").value;
  const description = document.getElementById("jobDescription").value.trim();

  const payload = {
    title: title,
    company: company,
    location: location,
    salary: salary,
    tag: tag,
    description: description,
    createdAtMillis: key ? (globalJobsList[key].createdAtMillis || Date.now()) : Date.now(),
    imageUrls: key ? (globalJobsList[key].imageUrls || [""]) : [""]
  };

  if (key) {
    // Edit Mode
    const singleJobRef = ref(db, `jobs/${key}`);
    update(singleJobRef, payload)
      .then(() => {
        closeModal();
        showToast("Job listing updated successfully!");
      })
      .catch((error) => {
        showToast("Failed to update job: " + error.message, "error");
      });
  } else {
    // Add Mode
    const newJobRef = push(jobsRef);
    set(newJobRef, payload)
      .then(() => {
        closeModal();
        showToast("New job published successfully to VantixPath app!");
      })
      .catch((error) => {
        showToast("Failed to publish job: " + error.message, "error");
      });
  }
});

// ==========================================
// DELETE / ARCHIVE JOBS
// ==========================================
function deleteJob(key) {
  if (confirm("Are you sure you want to permanently delete this job listing? Candidates in the Android app will immediately lose access to this listing.")) {
    const singleJobRef = ref(db, `jobs/${key}`);
    remove(singleJobRef)
      .then(() => {
        showToast("Job listing deleted and archived.");
      })
      .catch((error) => {
        showToast("Failed to delete job: " + error.message, "error");
      });
  }
}

// Sign Out Handler
const btnSignOut = document.getElementById("btnSignOut");
if (btnSignOut) {
  btnSignOut.addEventListener("click", () => {
    signOut(auth)
      .then(() => {
        window.location.href = "login.html";
      })
      .catch((error) => {
        showToast("Failed to sign out: " + error.message, "error");
      });
  });
}

// ==========================================
// ROLES RENDERING SYSTEM
// ==========================================
function renderRolesTable() {
  const tbody = document.getElementById("rolesListTable");
  if (!tbody) return;
  tbody.innerHTML = "";

  const searchQuery = rolesSearchInput.value.toLowerCase().trim();
  const keys = Object.keys(globalUsersList);

  if (keys.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="td-loading">No registered users found in the system.</td></tr>`;
    return;
  }

  let visibleCount = 0;
  keys.forEach(key => {
    const user = globalUsersList[key];
    if (!user || !user.profile) return;

    const profile = user.profile;
    const name = profile.name || "Unnamed Candidate";
    const email = profile.email || "No Email";
    const phone = profile.phone || "Not Provided";
    const location = profile.location || "Not Provided";
    const updatedAt = profile.updatedAt || Date.now();
    const dateFormatted = new Date(updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

    // Determine Role based on your specified Admin email
    const isAdmin = (email.toLowerCase() === "ajeshkumar.r2@gmail.com");
    const roleTitle = isAdmin ? "Admin / Recruiter" : "Client / Candidate";
    const badgeClass = isAdmin ? "badge-indigo" : "badge-emerald";

    // Search Filter Logic
    if (searchQuery &&
        !name.toLowerCase().includes(searchQuery) &&
        !email.toLowerCase().includes(searchQuery) &&
        !roleTitle.toLowerCase().includes(searchQuery)) {
      return;
    }

    visibleCount++;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="applicant-cell">
        <h4 style="color: white; font-weight: 600;">${name}</h4>
        <span style="font-size: 11px; color: var(--color-text-muted);">UID: ${key.substring(0, 8)}...</span>
      </td>
      <td><a href="mailto:${email}" style="color: #6366f1; text-decoration: none;">${email}</a></td>
      <td>${phone}</td>
      <td style="text-transform: capitalize;">📍 ${location}</td>
      <td>
        <span class="badge ${badgeClass}">${roleTitle}</span>
      </td>
      <td style="color: var(--color-text-muted);">${dateFormatted}</td>
    `;
    tbody.appendChild(tr);
  });

  if (visibleCount === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="td-loading">No users match your search criteria.</td></tr>`;
  }
}

// Live Roles Search Listener
rolesSearchInput.addEventListener("input", renderRolesTable);
