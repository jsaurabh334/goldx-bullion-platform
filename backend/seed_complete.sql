-- GOLD FX FRESH CLEAN SEEDING SCRIPT
-- Removes old legacy test data and seeds a curated, multi-level (L1-L8/21) & $100+ FD dataset for dashboard testing.

BEGIN;

-- 1. Wipe all operational tables cleanly
DELETE FROM commissions;
DELETE FROM investments;
DELETE FROM deposits;
DELETE FROM withdrawals;
DELETE FROM bank_accounts;
DELETE FROM kyc_requests;
DELETE FROM support_tickets;
DELETE FROM ledger_entries;
DELETE FROM user_earning_records;
DELETE FROM fraud_alerts;
DELETE FROM agent_campaigns;
DELETE FROM investment_plans;
DELETE FROM users;
DELETE FROM kv_configs WHERE id IN ('commission_rates', 'gateway');

-- 2. Insert Curated Accounts (1 Super Admin + 14 Unified Member/Partner Accounts across L1-L8 + 2 Branches)
INSERT INTO users (
  id, name, email, phone, password, role, agent_id, referral_code, referred_by, assigned_agent,
  deposit_wallet, earnings_wallet, fd_wallet, total_invested, total_earned,
  kyc_status, status, risk_flag, rank, profile_score, two_factor,
  team_count, team_volume, conversion_rate, monthly_target,
  is_activated, activated_at, current_level, created_at
)
VALUES
  -- Super Admin (hashed bcrypt)
  ('admin_1', 'Vikramaditya Singhania', 'admin@goldx.io', '+91 98765 43210', '$2a$10$XfLI7A1zNp5V9zZEsVCG.eMvFohyWloDAUUkSIJe0QjPbS3Tg0pWe', 'admin', '', 'GX-ADMIN', '', '', 15000.0, 4500.0, 0.0, 0.0, 0.0, 'verified', 'active', 'normal', 'Apex Founder', 100, true, 14, 34600.0, 32.0, 250000.0, true, '2026-07-01 10:00:00', 5, '2026-07-01 10:00:00'),

  -- Branch 1 Root Leader (hashed bcrypt)
  ('agent_1', 'Rajeshwar Sharma', 'agent@goldx.io', '+91 99887 76655', '$2a$10$HVzrWpv2WVh89WAIaBq0DOxJ72YvasXrVpOlQUEj8enl7nlZf4qRi', 'agent', 'GX-AG-7701', 'GX-AG-7701', '', '', 1200.0, 1850.0, 0.0, 2500.0, 3420.0, 'verified', 'active', 'normal', 'Gold Director', 96, true, 11, 19100.0, 24.5, 50000.0, true, '2026-08-10 11:30:00', 3, '2026-08-10 11:30:00'),

  -- Branch 1 Level 1 Wide Members (unlimited width at Level 1 under GX-AG-7701)
  ('user_1', 'Amitabh Verma', 'user@goldx.io', '+91 91234 56789', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4019', 'GX-USR-4019', 'GX-AG-7701', 'GX-AG-7701', 850.0, 920.0, 0.0, 2600.0, 1420.0, 'verified', 'active', 'normal', 'Silver Member', 95, false, 7, 10000.0, 21.0, 25000.0, true, '2026-09-15 12:00:00', 2, '2026-09-15 12:00:00'),
  ('usr_l1_2', 'Priya Nair', 'priya.nair@goldx.io', '+91 98201 11223', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4020', 'GX-USR-4020', 'GX-AG-7701', 'GX-AG-7701', 1500.0, 640.0, 0.0, 5000.0, 1180.0, 'verified', 'active', 'normal', 'Gold Member', 94, false, 0, 0.0, 0.0, 15000.0, true, '2026-10-02 10:30:00', 2, '2026-10-02 10:30:00'),
  ('usr_l1_3', 'Karan Malhotra', 'karan.m@goldx.io', '+91 98450 33445', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4021', 'GX-USR-4021', 'GX-AG-7701', 'GX-AG-7701', 400.0, 180.0, 0.0, 1500.0, 240.0, 'pending', 'active', 'normal', 'Bronze Member', 82, false, 0, 0.0, 0.0, 10000.0, true, '2026-11-05 14:15:00', 1, '2026-11-05 14:15:00'),
  ('usr_l1_4', 'Neha Kulkarni', 'neha.k@goldx.io', '+91 97110 55667', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4022', 'GX-USR-4022', 'GX-AG-7701', 'GX-AG-7701', 0.0, 0.0, 0.0, 0.0, 0.0, 'pending', 'active', 'normal', 'Bronze Member', 65, false, 0, 0.0, 0.0, 5000.0, false, '', 0, '2026-12-01 09:45:00'),

  -- Deep Unilevel Chain Levels 2 through 8 (under Amitabh Verma GX-USR-4019 -> demonstrates 21-level traversal)
  ('usr_l2_1', 'Rohan Deshmukh', 'rohan.d@goldx.io', '+91 98202 66778', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4031', 'GX-USR-4031', 'GX-USR-4019', 'GX-AG-7701', 600.0, 340.0, 0.0, 3000.0, 520.0, 'verified', 'active', 'normal', 'Silver Member', 90, false, 6, 7000.0, 18.0, 15000.0, true, '2026-10-12 11:00:00', 2, '2026-10-12 11:00:00'),
  ('usr_l3_1', 'Anjali Mehta', 'anjali.m@goldx.io', '+91 98112 88990', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4032', 'GX-USR-4032', 'GX-USR-4031', 'GX-AG-7701', 450.0, 210.0, 0.0, 2000.0, 320.0, 'verified', 'active', 'normal', 'Silver Member', 88, false, 5, 5000.0, 15.0, 10000.0, true, '2026-10-20 13:20:00', 1, '2026-10-20 13:20:00'),
  ('usr_l4_1', 'Vikrant Joshi', 'vikrant.j@goldx.io', '+91 98301 11335', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4033', 'GX-USR-4033', 'GX-USR-4032', 'GX-AG-7701', 300.0, 150.0, 0.0, 1500.0, 210.0, 'verified', 'active', 'normal', 'Bronze Member', 86, false, 4, 3500.0, 12.0, 8000.0, true, '2026-10-28 15:10:00', 1, '2026-10-28 15:10:00'),
  ('usr_l5_1', 'Sneha Iyer', 'sneha.i@goldx.io', '+91 98452 33557', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4034', 'GX-USR-4034', 'GX-USR-4033', 'GX-AG-7701', 250.0, 110.0, 0.0, 1200.0, 160.0, 'verified', 'active', 'normal', 'Bronze Member', 84, false, 3, 2300.0, 10.0, 5000.0, true, '2026-11-02 10:15:00', 1, '2026-11-02 10:15:00'),
  ('usr_l6_1', 'Siddharth Rao', 'siddharth.r@goldx.io', '+91 98210 11223', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4035', 'GX-USR-4035', 'GX-USR-4034', 'GX-AG-7701', 200.0, 95.0, 0.0, 1000.0, 140.0, 'verified', 'active', 'normal', 'Bronze Member', 83, false, 2, 1300.0, 8.0, 5000.0, true, '2026-11-10 11:45:00', 1, '2026-11-10 11:45:00'),
  ('usr_l7_1', 'Kavita Sen', 'kavita.s@goldx.io', '+91 98113 33669', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4036', 'GX-USR-4036', 'GX-USR-4035', 'GX-AG-7701', 150.0, 65.0, 0.0, 800.0, 90.0, 'verified', 'active', 'normal', 'Bronze Member', 80, false, 1, 500.0, 5.0, 3000.0, true, '2026-11-18 16:00:00', 1, '2026-11-18 16:00:00'),
  ('usr_l8_1', 'Arjun Verma', 'arjun.v@goldx.io', '+91 98302 55881', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-4037', 'GX-USR-4037', 'GX-USR-4036', 'GX-AG-7701', 100.0, 40.0, 0.0, 500.0, 45.0, 'verified', 'active', 'normal', 'Bronze Member', 79, false, 0, 0.0, 0.0, 3000.0, true, '2026-11-24 12:30:00', 1, '2026-11-24 12:30:00'),

  -- Branch 2 Independent Partner & Frozen/Risk Account (tests multi-branch & compliance states)
  ('agent_2', 'Meenakshi Iyer', 'meenakshi@goldx.io', '+91 98450 88220', '$2a$10$HVzrWpv2WVh89WAIaBq0DOxJ72YvasXrVpOlQUEj8enl7nlZf4qRi', 'agent', 'GX-AG-8822', 'GX-AG-8822', '', '', 2000.0, 3200.0, 0.0, 6000.0, 4800.0, 'verified', 'active', 'normal', 'Platinum Ambassador', 98, true, 2, 5000.0, 26.0, 100000.0, true, '2026-08-05 09:15:00', 4, '2026-08-05 09:15:00'),
  ('usr_b2_1', 'Devendra Patil', 'dev.patil@goldx.io', '+91 99201 55667', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-8801', 'GX-USR-8801', 'GX-AG-8822', 'GX-AG-8822', 900.0, 720.0, 0.0, 4000.0, 960.0, 'verified', 'active', 'normal', 'Gold Member', 92, false, 0, 0.0, 0.0, 25000.0, true, '2026-09-20 10:00:00', 2, '2026-09-20 10:00:00'),
  ('usr_risk_1', 'Farhan Qureshi', 'farhan.q@goldx.io', '+91 98306 77003', '$2a$10$dQY0ZGYQ2rhFupWryJ51PeG6ajb0gs1NbWLur.B08DiX4lGJ/9i82', 'agent', 'GX-USR-9901', 'GX-USR-9901', 'GX-AG-8822', 'GX-AG-8822', 250.0, 50.0, 0.0, 1000.0, 50.0, 'pending', 'frozen', 'high_risk', 'Bronze Member', 45, false, 0, 0.0, 0.0, 5000.0, false, '', 0, '2026-11-15 15:40:00');

-- 3. Seed 3 Official $100+ USDT Fixed Deposit Plans (3M 10%/mo, 6M 13.4%/mo, 12M 16.66%/mo)
INSERT INTO investment_plans (id, name, daily_roi, monthly_roi, tenure_days, min_amount, max_amount, category, description, compounding, popular, status)
VALUES
  ('plan_1', '3-Month USDT Fixed Deposit (FD)', 0.3333, 10.0, 90, 100.0, 50000.0, 'USDT FD · 10%/mo (3 Months)', '3-Month USDT Fixed Deposit ($100 minimum) earning 10% monthly interest (0.3333%/day), credited daily to your FD Wallet every day.', false, true, 'active'),
  ('plan_2', '6-Month USDT Fixed Deposit (FD)', 0.4467, 13.4, 180, 100.0, 100000.0, 'USDT FD · 13.4%/mo (6 Months)', '6-Month USDT Fixed Deposit ($100 minimum) earning 13.4% monthly interest (0.4467%/day), credited daily to your FD Wallet every day.', true, false, 'active'),
  ('plan_3', '12-Month USDT Fixed Deposit (FD)', 0.5553, 16.66, 360, 100.0, 250000.0, 'USDT FD · 16.66%/mo (12 Months)', '12-Month USDT Fixed Deposit ($100 minimum) earning 16.66% monthly interest (0.5553%/day), credited daily to your FD Wallet every day.', true, false, 'active');

-- 4. Seed Relevant Active & Matured FD Contracts across Users & Plans
INSERT INTO investments (id, cert_no, user_id, user_name, plan_id, plan_name, amount, daily_return, total_earned, start_date, maturity_date, status, days_left, gold_weight_gms, early_closeable)
VALUES
  ('INV-8801', 'GX-CERT-2026-8801-FD', 'user_1', 'Amitabh Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 500.0, 1.67, 62.70, '2026-10-15', '2027-01-13', 'active', 35, 0, true),
  ('INV-8802', 'GX-CERT-2026-8802-FD', 'user_1', 'Amitabh Verma', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1000.0, 4.47, 122.50, '2026-10-20', '2027-04-18', 'active', 130, 0, false),
  ('INV-8803', 'GX-CERT-2026-8803-FD', 'user_1', 'Amitabh Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 1100.0, 3.67, 83.49, '2026-11-01', '2027-01-30', 'active', 52, 0, true),
  ('INV-9001', 'GX-CERT-2026-9001-FD', 'user_1', 'Amitabh Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 500.0, 1.67, 150.00, '2026-08-01', '2026-10-30', 'matured', 0, 0, false),
  ('INV-1001', 'GX-CERT-2026-1001-FD', 'usr_l1_2', 'Priya Nair', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 5000.0, 27.77, 1180.00, '2026-10-05', '2027-09-30', 'active', 295, 0, false),
  ('INV-2001', 'GX-CERT-2026-2001-FD', 'agent_1', 'Rajeshwar Sharma', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 2500.0, 11.17, 560.00, '2026-09-15', '2027-03-14', 'active', 95, 0, false),
  ('INV-2002', 'GX-CERT-2026-2002-FD', 'usr_l1_3', 'Karan Malhotra', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1500.0, 6.70, 210.00, '2026-11-05', '2027-05-04', 'active', 146, 0, false),
  ('INV-2003', 'GX-CERT-2026-2003-FD', 'usr_l2_1', 'Rohan Deshmukh', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 3000.0, 13.40, 480.00, '2026-10-15', '2027-04-13', 'active', 125, 0, false),
  ('INV-2004', 'GX-CERT-2026-2004-FD', 'usr_l3_1', 'Anjali Mehta', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 2000.0, 6.67, 290.00, '2026-10-22', '2027-01-20', 'active', 42, 0, true),
  ('INV-2005', 'GX-CERT-2026-2005-FD', 'usr_l6_1', 'Siddharth Rao', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1000.0, 4.47, 125.00, '2026-11-10', '2027-05-09', 'active', 151, 0, false),
  ('INV-2006', 'GX-CERT-2026-2006-FD', 'agent_2', 'Meenakshi Iyer', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 6000.0, 33.32, 2400.00, '2026-08-20', '2027-08-15', 'active', 249, 0, false),
  ('INV-2007', 'GX-CERT-2026-2007-FD', 'usr_b2_1', 'Devendra Patil', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 4000.0, 22.21, 960.00, '2026-09-20', '2027-09-15', 'active', 280, 0, false),
  ('INV-1002', 'GX-CERT-2026-1002-FD', 'usr_l4_1', 'Vikrant Joshi', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1500.0, 6.70, 268.00, '2026-11-01', '2027-04-30', 'active', 142, 0, false),
  ('INV-1003', 'GX-CERT-2026-1003-FD', 'usr_l5_1', 'Sneha Iyer', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1200.0, 5.36, 214.40, '2026-11-02', '2027-05-01', 'active', 143, 0, false),
  ('INV-1004', 'GX-CERT-2026-1004-FD', 'usr_l7_1', 'Kavita Sen', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 800.0, 2.67, 80.10, '2026-11-08', '2027-02-06', 'active', 59, 0, true),
  ('INV-1005', 'GX-CERT-2026-1005-FD', 'usr_l8_1', 'Arjun Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 500.0, 1.67, 41.75, '2026-11-12', '2027-02-10', 'active', 63, 0, true),
  ('INV-1006', 'GX-CERT-2026-1006-FD', 'usr_risk_1', 'Farhan Qureshi', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 1000.0, 3.33, 66.60, '2026-11-18', '2027-02-16', 'active', 69, 0, true);

-- 5. Seed Multi-Month Approved + Pending Deposits (powers 6M Capital Flow Chart & Action Queue)
INSERT INTO deposits (id, user_id, user_name, amount, method, reference_utr, status, created_at)
VALUES
  ('DEP-HIST-01', 'agent_2', 'Meenakshi Iyer', 8000.0, 'USDT (TRC20)', 'TRC20-8822-JUL01', 'approved', '2026-07-18 11:00:00'),
  ('DEP-HIST-02', 'agent_1', 'Rajeshwar Sharma', 3700.0, 'USDT (BEP20)', 'BEP20-7701-AUG10', 'approved', '2026-08-10 12:15:00'),
  ('DEP-HIST-03', 'usr_b2_1', 'Devendra Patil', 4900.0, 'USDT (TRC20)', 'TRC20-8801-SEP20', 'approved', '2026-09-20 09:40:00'),
  ('DEP-HIST-04', 'usr_l1_2', 'Priya Nair', 6500.0, 'USDT (BEP20)', 'BEP20-4020-OCT05', 'approved', '2026-10-05 14:20:00'),
  ('DEP-HIST-05', 'user_1', 'Amitabh Verma', 3450.0, 'USDT (TRC20)', 'TRC20-4019-NOV01', 'approved', '2026-11-01 10:30:00'),
  ('DEP-HIST-06', 'usr_l6_1', 'Siddharth Rao', 1200.0, 'USDT (BEP20)', 'BEP20-4035-DEC02', 'approved', '2026-12-02 16:00:00'),
  ('DEP-PEND-01', 'user_1', 'Amitabh Verma', 1500.0, 'USDT (BEP20)', '0x9988A77B66C55D44E33F22A1109988', 'pending', '2026-12-08 18:10:00'),
  ('DEP-PEND-02', 'usr_l1_3', 'Karan Malhotra', 2000.0, 'USDT (TRC20)', 'TR9988X77Y66Z55W44V33U22T11SEED', 'pending', '2026-12-09 09:15:00');

-- 6. Seed Multi-Month Approved + Pending Withdrawals (Earnings + FD Wallet)
INSERT INTO withdrawals (id, user_id, user_name, user_role, amount, fee, net_amount, method, source_wallet, bank_name, account_no, ifsc, upi_id, status, utr, created_at)
VALUES
  ('WDR-HIST-01', 'agent_2', 'Meenakshi Iyer', 'agent', 1600.0, 80.0, 1520.0, 'USDT (TRC20)', 'earnings', 'TRC-20 (TRON)', 'TXn9MeenakshiTRC20PayoutAddress8822', '', '', 'approved', 'TXHASH-TRC20-8822-01', '2026-08-25 14:00:00'),
  ('WDR-HIST-02', 'agent_1', 'Rajeshwar Sharma', 'agent', 950.0, 47.5, 902.5, 'USDT (BEP20)', 'earnings', 'BEP-20 (BSC)', '0x7701RajeshwarBEP20VaultAddress991', '', '', 'approved', 'TXHASH-BEP20-7701-02', '2026-09-28 15:30:00'),
  ('WDR-HIST-03', 'usr_l1_2', 'Priya Nair', 'agent', 540.0, 27.0, 513.0, 'USDT (TRC20)', 'fd', 'TRC-20 (TRON)', 'TPriya4020TRC20WalletVerified7712', '', '', 'approved', 'TXHASH-TRC20-4020-03', '2026-10-29 12:45:00'),
  ('WDR-HIST-04', 'user_1', 'Amitabh Verma', 'agent', 420.0, 21.0, 399.0, 'USDT (BEP20)', 'earnings', 'BEP-20 (BSC)', '0x4019AmitabhBEP20WalletVerified44', '', '', 'approved', 'TXHASH-BEP20-4019-04', '2026-11-26 17:10:00'),
  ('WDR-PEND-01', 'agent_1', 'Rajeshwar Sharma', 'agent', 350.0, 17.5, 332.5, 'USDT (TRC20)', 'earnings', 'TRC-20 (TRON)', 'TRajeshwar7701TRC20PayoutTarget88', '', '', 'pending', '', '2026-12-08 19:20:00'),
  ('WDR-PEND-02', 'user_1', 'Amitabh Verma', 'agent', 120.0, 6.0, 114.0, 'USDT (BEP20)', 'fd', 'BEP-20 (BSC)', '0x4019AmitabhBEP20FDWalletTarget99', '', '', 'pending', '', '2026-12-09 10:05:00');

-- 7. Seed Multi-Level Commissions (L1 through L6 aligned to 12.10% 21-Level Matrix)
INSERT INTO commissions (id, agent_id, agent_name, from_user_id, from_user_name, level, investment_sum, percentage, earned_amount, created_at, status)
VALUES
  ('COMM-7701-1', 'GX-AG-7701', 'Rajeshwar Sharma', 'user_1', 'Amitabh Verma', 1, 2600.0, 3.0, 78.0, '2026-10-15 15:35:00', 'settled'),
  ('COMM-7701-2', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_l1_2', 'Priya Nair', 1, 5000.0, 3.0, 150.0, '2026-10-05 14:25:00', 'settled'),
  ('COMM-7701-3', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_l1_3', 'Karan Malhotra', 1, 1500.0, 3.0, 45.0, '2026-11-05 14:20:00', 'pending'),
  ('COMM-7701-4', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_l2_1', 'Rohan Deshmukh', 2, 3000.0, 2.0, 60.0, '2026-10-15 12:10:00', 'settled'),
  ('COMM-7701-5', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_l3_1', 'Anjali Mehta', 3, 2000.0, 1.5, 30.0, '2026-10-22 13:25:00', 'settled'),
  ('COMM-7701-6', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_l6_1', 'Siddharth Rao', 6, 1000.0, 0.5, 5.0, '2026-11-10 11:50:00', 'pending'),
  ('COMM-4019-1', 'GX-USR-4019', 'Amitabh Verma', 'usr_l2_1', 'Rohan Deshmukh', 1, 3000.0, 3.0, 90.0, '2026-10-15 12:10:00', 'settled'),
  ('COMM-4019-2', 'GX-USR-4019', 'Amitabh Verma', 'usr_l3_1', 'Anjali Mehta', 2, 2000.0, 2.0, 40.0, '2026-10-22 13:25:00', 'settled'),
  ('COMM-4019-3', 'GX-USR-4019', 'Amitabh Verma', 'usr_l6_1', 'Siddharth Rao', 5, 1000.0, 0.5, 5.0, '2026-11-10 11:50:00', 'pending'),
  ('COMM-8822-1', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_b2_1', 'Devendra Patil', 1, 4000.0, 3.0, 120.0, '2026-09-20 10:05:00', 'settled');

-- 8. Seed Ledger Entries
INSERT INTO ledger_entries (id, date, user_id, user_name, type, description, debit, credit, balance, reference, category, status, agent_id)
VALUES
  ('LEDG-1001', '2026-10-05 14:20:00', 'usr_l1_2', 'Priya Nair', 'CRYPTO_DEPOSIT', 'USDT BEP20 Deposit Approved', 0, 6500.0, 6500.0, 'BEP20-4020-OCT05', 'DEPOSIT', 'settled', 'GX-AG-7701'),
  ('LEDG-1002', '2026-10-15 15:30:00', 'user_1', 'Amitabh Verma', 'INVESTMENT_PURCHASE', 'Allocated to 3-Month USDT Fixed Deposit (FD)', 500.0, 0, 850.0, 'INV-8801', 'INVESTMENT', 'settled', 'GX-AG-7701'),
  ('LEDG-1003', '2026-10-20 11:00:00', 'user_1', 'Amitabh Verma', 'INVESTMENT_PURCHASE', 'Allocated to 6-Month USDT Fixed Deposit (FD)', 1000.0, 0, 1850.0, 'INV-8802', 'INVESTMENT', 'settled', 'GX-AG-7701'),
  ('LEDG-1004', '2026-11-01 10:30:00', 'user_1', 'Amitabh Verma', 'CRYPTO_DEPOSIT', 'USDT TRC20 Deposit Approved', 0, 3450.0, 3450.0, 'TRC20-4019-NOV01', 'DEPOSIT', 'settled', 'GX-AG-7701'),
  ('LEDG-1005', '2026-11-10 11:50:00', 'agent_1', 'Rajeshwar Sharma', 'COMMISSION_SETTLEMENT', 'Multi-Tier Unilevel Overrides Credited (L1-L3)', 0, 768.0, 1850.0, 'SETTLE-7701-NOV10', 'COMMISSION', 'settled', 'GX-AG-7701'),
  ('LEDG-1006', '2026-11-26 17:10:00', 'user_1', 'Amitabh Verma', 'WITHDRAWAL', 'USDT BEP20 Payout Settled', 420.0, 0, 920.0, 'WDR-HIST-04', 'WITHDRAWAL', 'settled', 'GX-AG-7701');

-- 9. Seed Verified Bank Accounts (for Bank Toggle ON testing)
INSERT INTO bank_accounts (id, user_id, bank_name, account_holder, account_no, ifsc, is_primary, is_verified)
VALUES
  ('BANK-1', 'user_1', 'HDFC Bank Ltd', 'Amitabh Verma', '50100234918231', 'HDFC0000128', true, true),
  ('BANK-2', 'agent_1', 'State Bank of India', 'Rajeshwar Sharma', '309918273645', 'SBIN0004521', true, true),
  ('BANK-3', 'agent_2', 'ICICI Bank Ltd', 'Meenakshi Iyer', '001105029384', 'ICIC0000011', true, true);

-- 10. Seed KYC Requests (3 Verified + 2 Pending for Action Queue)
INSERT INTO kyc_requests (id, user_id, user_name, user_email, user_role, document_type, document_no, pan_no, document_url, status, remarks, submitted_at)
VALUES
  ('KYC-1', 'user_1', 'Amitabh Verma', 'user@goldx.io', 'agent', 'Aadhaar Card', '9123-4567-8901', 'ABCDE1234F', '/uploads/kyc/user_1_aadhaar.pdf', 'verified', 'Biometrics & PAN verified', '2026-09-15 13:00:00'),
  ('KYC-2', 'agent_1', 'Rajeshwar Sharma', 'agent@goldx.io', 'agent', 'Passport', 'Z9823145', 'FGHIJ5678K', '/uploads/kyc/agent_1_passport.pdf', 'verified', 'Verified partner leader identity', '2026-08-10 12:00:00'),
  ('KYC-3', 'agent_2', 'Meenakshi Iyer', 'meenakshi@goldx.io', 'agent', 'Aadhaar Card', '9845-0882-2011', 'KLMNO9012P', '/uploads/kyc/agent_2_aadhaar.pdf', 'verified', 'Corporate partner KYC verified', '2026-08-05 10:00:00'),
  ('KYC-4', 'usr_l1_3', 'Karan Malhotra', 'karan.m@goldx.io', 'agent', 'Aadhaar Card', '9845-0334-4511', 'PQRST3456Q', '/uploads/kyc/karan_aadhaar.pdf', 'pending', 'Awaiting manual compliance verification', '2026-11-05 14:30:00'),
  ('KYC-5', 'usr_l1_4', 'Neha Kulkarni', 'neha.k@goldx.io', 'agent', 'PAN Card', 'UVWXY7890R', 'UVWXY7890R', '/uploads/kyc/neha_pan.pdf', 'pending', 'PAN document uploaded for review', '2026-12-01 10:00:00');

-- 11. Seed 3 Campaigns & 2 Support Tickets
INSERT INTO agent_campaigns (id, agent_id, name, tag, clicks, signups, conversions, total_volume, active, created_at)
VALUES
  ('CAMP-1', 'GX-AG-7701', '12M 16.66% FD Partner Drive', 'fd12m', 340, 28, 12, 18500.0, true, '2026-10-01 09:00:00'),
  ('CAMP-2', 'GX-AG-7701', 'Q4 USDT Crypto Onboarding', 'usdtq4', 215, 19, 8, 9200.0, true, '2026-11-01 10:00:00'),
  ('CAMP-3', 'GX-AG-8822', 'Institutional Liquidity Desk', 'inst88', 410, 31, 15, 24000.0, true, '2026-09-15 11:00:00');

INSERT INTO support_tickets (id, user_id, user_name, subject, message, status, created_at)
VALUES
  ('TKT-101', 'user_1', 'Amitabh Verma', 'Verify FD Wallet daily interest credit timing', 'When is the daily FD interest credited to FD Wallet each day?', 'resolved', '2026-11-28 11:00:00'),
  ('TKT-102', 'usr_l1_3', 'Karan Malhotra', 'KYC verification timeline inquiry', 'Uploaded Aadhaar details yesterday for FD withdrawal eligibility.', 'open', '2026-12-08 16:40:00');

-- 12. Ensure 21-level commission rates array is persisted cleanly (Total = 12.10%)
INSERT INTO kv_configs (id, value)
VALUES ('commission_rates', '[3,2,1.5,1,0.5,0.5,0.5,0.5,0.5,0.5,0.2,0.2,0.2,0.2,0.2,0.1,0.1,0.1,0.1,0.1,0.1]');

COMMIT;
