# BreakDownMachine — Industrial Maintenance & KYT Operations UI

A modern, role-based web application designed to streamline factory floor machine breakdown reporting, repair scheduling, digital **KYT (*Kiken Yochi Training* / Hazard Prediction)** safety workflows, and real-time **MTTR (*Mean Time to Repair*)** analytics.

Built with **Svelte 5 (Runes)**, **SvelteKit**, **TypeScript**, **Bootstrap 5**, and **Chart.js**, this frontend interfaces with a RESTful ASP.NET Core backend to digitize end-to-end maintenance operations.

![Svelte](https://img.shields.io/badge/Svelte-5-FF3E00?style=flat-square&logo=svelte&logoColor=white)
![SvelteKit](https://img.shields.io/badge/SvelteKit-2-FF3E00?style=flat-square&logo=svelte&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-5.3-7952B3?style=flat-square&logo=bootstrap&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.4-FF6384?style=flat-square&logo=chartdotjs&logoColor=white)

---

## Key Features

### 1. End-to-End Maintenance & Digital KYT Workflow
Digitizes the entire lifecycle of machine downtime into an auditable, multi-stage approval pipeline:
1. **Breakdown Reporting:** Production leaders submit machine breakdown reports with emergency-stop safety checklists.
2. **Repair Scheduling:** Production managers triage incoming reports, assign target repair dates, or reject invalid reports with mandatory feedback.
3. **Digital KYT Safety Assessment:** Maintenance leaders assign technicians, evaluate **7 bitwise hazard categories** (impact, electrical shock, heavy objects, chemical exposure, entanglement, etc.), and document risk controls across three operational phases (**Preparation**, **Execution**, and **Confirmation**).
4. **Safety Approval & Execution:** Maintenance managers review and approve/reject KYT assessments before repair execution begins.
5. **Completion & Restoration:** Once repairs finish, machines are restored to `Operasional` status and downtime metrics are automatically recorded.

### 2. Granular Role-Based Access Control (RBAC)
Dynamic navigation, route guards, and UI permissions tailored to **6 distinct user roles**:

| Role | Primary Responsibilities | Accessible Modules |
| :--- | :--- | :--- |
| **Super Admin** | Account verification, user & technician management, full master data control | Business Units, Production Lines, Machines, User Management, User Verification |
| **Admin** | Facility & asset master data configuration | Business Units, Production Lines, Machines |
| **Leader Production** | Report operational machine breakdowns | Home, Dashboard, Notifications, Report Breakdown |
| **Manager Production** | Triage breakdown reports and schedule maintenance windows | Home, Dashboard, Notifications, Broken Machines (Scheduling) |
| **Leader Maintenance** | Draft KYT safety forms, assign technicians, and finalize completed repairs | Home, Dashboard, Notifications, Repair Schedules, Completed Repairs |
| **Manager Maintenance** | Audit/approve KYT safety assessments and export Excel reports | Home, Dashboard, Notifications, KYT Approvals, Excel Export |

### 3. Real-Time Operational & MTTR Analytics Dashboard
* **Live KPI Summary:** Instant overview of Total Machines, Operational, Broken/Pending, and In-Repair assets.
* **Interactive Visualizations (Chart.js):**
  * Machine Status Distribution *(Doughnut Chart)*
  * Breakdown Frequency Trend *(Dynamic hourly/daily/monthly Line Chart)*
  * Top Breakdowns by Production Line *(Horizontal Bar Chart)*
  * Total Repair Duration — Report to Completion *(Horizontal Bar Chart)*
  * Technician Execution Duration — KYT Approval to Completion *(Horizontal Bar Chart)*
* **Flexible Filtering & Export:** Filter analytics across 5 time windows (`Today`, `7 Days`, `1 Month`, `6 Months`, `1 Year`), adjust Top-N rankings (`Top 5 / 10 / 20`), and export date-bounded `.xlsx` maintenance reports.

### 4. Reactive State, Cross-Tab Sync & Smart Polling
* **Svelte 5 Runes Architecture:** Fine-grained reactivity powered by `$state`, `$derived`, `$effect`, and reusable `Resource<T, P>` wrappers with `AbortController` request cancellation.
* **Cross-Tab Synchronization:** Mutations automatically broadcast via `BroadcastChannel` and `localStorage` events so open browser tabs stay synchronized without manual refreshes.
* **Visibility-Aware Notification Polling:** Background polling pauses automatically when browser tabs are inactive and delivers actionable toast notifications upon new events.

### 5. Security & UX Engineering
* **In-Memory JWT & Silent Refresh:** Access tokens are stored strictly in memory (never `localStorage`) and automatically refreshed via `HttpOnly` cookies upon `401 Unauthorized` responses, with automatic request retry and open-redirect protection on `returnUrl`.
* **Adaptive Light & Dark Mode:** Persistent theme switching (`data-bs-theme`) that dynamically updates UI surfaces and Chart.js canvas palettes.
* **URL-Driven Table State:** Search queries, status filters, and pagination parameters sync cleanly with URL query strings for bookmarkable views.

---

## Screenshots

> *Tip: Replace these placeholders with screenshots of your Light/Dark mode views before publishing.*

| Dashboard & Analytics (Light Mode) | Digital KYT Safety Form (Dark Mode) |
| :---: | :---: |
| <img width="1919" height="917" alt="image" src="https://github.com/user-attachments/assets/5c202458-f538-4b8c-b746-bed6bfce8ac7" /> | <img width="1919" height="920" alt="image" src="https://github.com/user-attachments/assets/0e6c2312-51eb-4f1d-816b-89bda9980230" /> |

---

## Project Structure

```text
src/
├── lib/
│   ├── api/            # Typed HTTP client, silent token refresh, and domain API modules
│   ├── components/     # Reusable UI primitives (PageHeader, Pagination, Modals, Sidebar, Toasts)
│   ├── features/       # Domain-specific components (Admin, Auth, Dashboard Charts, KYT, Production)
│   ├── state/          # Svelte 5 Rune stores (auth, notifications, resource loader, cross-tab sync, theme)
│   ├── types/          # End-to-end TypeScript DTOs and domain interfaces
│   └── utils/          # Date/WIB formatters, role constants, bitmask options, URL query helpers
├── routes/
│   ├── (app)/          # Protected workspace routes with RBAC layout guards
│   ├── login/          # Authentication view
│   └── register/       # Self-service registration with admin approval flow
└── app.css             # Custom design tokens, theme variables, and component styles
