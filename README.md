# Gold FX – Extended Multi-Role MLM & Digital Bullion Ecosystem

A high-yield digital bullion wealth & MLM management system built with **React** (Vite + Tailwind CSS + Lucide Icons) on the frontend and **Go (Golang)** with Gin REST API on the backend.

---

## 🌟 Portals & Feature Scope

### 1. 🛡️ Super Admin Extended Suite (`/admin`)

#### **Dashboard & Business Analytics**
* **Timeframe Matrix Comparison:** Daily, Weekly, Monthly, and Yearly comparison toggles.
* **Top Performing Agents Leaderboard:** Ranked by team volume generated and active investor count.
* **Top Investors Leaderboard:** Ranked by total bullion capital invested.
* **Dual Reconciliation Matrix:** ICICI current account statement matching vs Razorpay settled gateways with 0-discrepancy detection.
* **30-Day Liability & Growth Forecasting:** Accrued daily yield liability vs 142.5% overcollateralized bullion reserve cushion.

#### **Agent Management (`/admin/agents`)**
* **Onboarding Desk:** Form to create and activate new agent leaders with automatic unique Agent IDs (`GX-AG-XXXX`).
* **Interactive Hierarchy Tree:** Multi-level visual downline tree explorer (Root sponsor → Level 1 → Level 5).
* **Conversion Rate Metrics:** Real-time click-to-funded conversion percentages.
* **Settlement Cycle Execution:** One-click batch commission payout approval to agent's verified bank account.

#### **Investor User Management (`/admin/users`)**
* **Advanced Multi-Filter:** Filter by AML Risk Flag (`normal`, `medium_risk`, `high_risk`), KYC status, and balance tiers.
* **Bulk Data Controls:** 1-Click CSV bulk export and import.
* **Sponsor Reassignment Desk:** Reassign any investor to a new Agent Leader with dynamic downline recalculation.
* **Hardware & Device Tracking Modal:** Inspect device name, IP address, geolocation (e.g. Mumbai, Bengaluru), and last active timestamps.
* **Account Freeze Controls:** Instant suspension or activation.

#### **Centralized Double-Entry Accounting Ledger (`/admin/ledger`)**
* **Immutable Accounting Records:** Tracks every `DEPOSIT`, `INVESTMENT`, `DAILY_ROI`, `COMMISSION`, `WITHDRAWAL`, and `MANUAL_ADJUSTMENT`.
* **Manual Balance Adjustment Modal:** Credit or debit balances with mandatory corporate compliance audit remarks.

#### **Fraud & AML Risk Monitoring Center (`/admin/fraud-risk`)**
* **Duplicate Hardware / IP Detection:** Identifies multiple registrations from the identical hardware fingerprint or subnet.
* **Rapid Withdrawal Surveillance:** Flags immediate withdrawals requested within 2 hours of deposit confirmation.
* **One-Click Incident Resolution & Account Freeze.**

#### **Automation Engine & Scheduled Cron Jobs (`/admin/automation`)**
* **Daily Midnight ROI Yield Runner:** Distributes daily contract earnings at 00:00 UTC (1-click manual trigger or automated cron).
* **Payment Gateway Reconciliation Runner:** Reconciles webhooks with bank statements.
* **1-Click Encrypted Database Backup:** Creates AES-256 S3 encrypted database snapshots.

#### **Security & System Health (`/admin/security`)**
* **Real-Time Telemetry:** API Latency (18ms), System Uptime (99.98%), Memory footprint (42MB Go binary).
* **Two-Factor Authentication (2FA) Policy:** Mandatory enforcement for staff and agents.
* **Corporate IP Whitelist Manager:** Restricts admin access to sanctioned IPv4/IPv6 CIDR blocks.

#### **CMS & Website Dynamic Content Management (`/admin/cms`)**
* **Dynamic Global Announcement Ticker:** Broadcasts urgent updates or festive ROI bonuses across user & agent dashboards with real-time toggle.
* **Dynamic Knowledge Base (FAQs):** Add, update, and manage FAQ categories feeding directly into the User Support portal.
* **24K Gold Spot Benchmark & Vault Custody:** Real-time MCX rate tuning, 24h market trend percentage, and Lloyd's insured custodian vault declarations.
* **SEO Meta & Purity Guarantee Policy:** Custom brand headers and physical bullion guarantee clause management.

---

### 2. 💼 Agent Partner Extended Suite (`/agent`)

* **Agent Dashboard (`/agent`):** Unique Agent ID badge (`GX-AG-7701`), rank progression meter, team volume, and withdrawable commission wallet.
* **Referral Campaigns Builder (`/agent/campaigns`):**
  - Create custom campaign tags (`?camp=diwali26`, `?camp=hnw_gold`).
  - Funnel metrics: Total Clicks, Signups, Conversions, and Volume generated.
  - Downloadable Marketing Kit: WhatsApp stories, Instagram banners, and Investor Pitch Decks (.PDF).
* **My Team Network (`/agent/team`):** Assigned investors, individual capital allocations, daily accrual rate, and KYC state.
* **Commission Ledger (`/agent/commissions`):** Real-time breakdown of direct 8% sponsor commissions and multi-generation overrides.
* **Agent Wallet & Withdrawals (`/agent/wallet`):** Request payouts to Bank or UPI with 5% TDS deduction audit.
* **Account Security (`/agent/security`):** 2FA toggle, active login devices, and remote session termination.

---

### 3. 👤 Investor User Extended Suite (`/user`)

* **Investor Portfolio (`/user`):** Portfolio value, Deposit Wallet vs Earnings Wallet, daily accrual rate, and profile score (85%).
* **Digital Bullion Marketplace (`/user/plans`):** Browse yield plans (*1.75% Daily Pro, 2.2% Sovereign FD, 3.0% Diamond Crown*).
* **My Contracts & Certificates (`/user/investments`):**
  - **Official Bullion Certificate of Deposit Modal:** Gold foil seal, unique Certificate Serial No (`GX-CERT-2026-XXXX-GOLD`), 24K 99.9% hallmark authenticity seal, bullion grams, and QR verification.
  - **Early Liquidation Request:** Instant cancellation with 10% penalty calculation and refund to Deposit Wallet.
  - **Auto-Renewal on Maturity:** 1-Click reinvestment flag.
* **Deposit Funds & Gateway (`/user/deposit`):** Dynamic UPI QR Code, Bank IMPS Details, Razorpay simulated instant gateway, and USDT TRC-20 crypto.
* **Wallet & Ledger (`/user/wallet`):** Detailed transaction log, official voucher/receipt modal, and Form 16A tax statement download.
* **Bank Accounts (`/user/bank-accounts`):** Link multiple bank accounts with penny-drop verification and primary payout selection.
* **Referral Network (`/user/referrals`):** Personal referral link, direct sponsored members, and 8% commission ledger.
* **KYC Compliance (`/user/kyc`):** Aadhaar and PAN submission with live status badge.
* **Security & Preferences (`/user/security`):** 2FA toggle, password change, WhatsApp/SMS/Email notification toggles, language switcher, and account closure request.
* **Support & Live Concierge (`/user/support`):** Ticket desk, FAQs, and **24/7 Interactive Live Chat Drawer**.

---

## 🔑 Demo Access Credentials

| Role | Email / ID | Password | Access URL |
| :--- | :--- | :--- | :--- |
| **🛡️ Super Admin** | `admin@goldx.io` | `admin123` | [http://localhost:5173/admin](http://localhost:5173/admin) |
| **💼 Agent Leader** | `agent@goldx.io` (`GX-AG-7701`) | `agent123` | [http://localhost:5173/agent](http://localhost:5173/agent) |
| **👤 Investor User** | `user@goldx.io` (`GX-USR-4019`) | `user123` | [http://localhost:5173/user](http://localhost:5173/user) |
