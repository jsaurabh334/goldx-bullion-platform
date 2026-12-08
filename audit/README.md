# GoldFX Technical Audit & Implicit State Verification

Is folder mein platform ka complete interactive web audit report aur automated verification scripts hain:

## Files
- [goldfx_deep_architecture_audit_report.html](./goldfx_deep_architecture_audit_report.html) — Interactive Web Audit Report (Architecture & Connections map, 6 State-Flow diagrams, searchable 96-check Implicit State Matrix, RBAC table, aur Bug Fixes log). Browser mein open karke dekh sakte hain.
- [verify_all_implicit_states.py](./verify_all_implicit_states.py) — Full-platform automated verification script (**96 implicit state checks** across Auth, RBAC, Deposits, Activation, Investments/ROI, Referrals, Withdrawals/KYC, Banking, Ledger, and Bonanza).
- [verify_referral_states.py](./verify_referral_states.py) — Dedicated referral & multi-tier commission state verification (**13 implicit state checks**).

## Kaise Run Karein
Make sure backend (`:8085`), frontend (`:5173`), aur PostgreSQL (`:5433`) running hon:

```bash
# Full-platform 96-check audit suite
python3 audit/verify_all_implicit_states.py

# Dedicated 13-check referral state suite
python3 audit/verify_referral_states.py
```
