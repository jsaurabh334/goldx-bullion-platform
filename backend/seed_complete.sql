-- GOLD FX COMPLETE PRODUCTION SEEDING SCRIPT
-- Cleans all test junk while strictly preserving base schema and demo credentials.

BEGIN;

-- 1. Wipe non-core operational data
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
DELETE FROM users;

-- 2. Insert Super Admin & Agents
INSERT INTO users (id, name, email, phone, password, role, agent_id, referral_code, referred_by, assigned_agent, deposit_wallet, earnings_wallet, total_invested, total_earned, kyc_status, status, risk_flag, rank, profile_score, two_factor, team_count, team_volume, conversion_rate, monthly_target, is_activated, activated_at, current_level, created_at)
VALUES 
  ('admin_1', 'Vikramaditya Singhania', 'admin@goldx.io', '+91 98765 43210', 'admin123', 'admin', '', 'GX-ADMIN', '', '', 15000.0, 4500.0, 0, 0, 'verified', 'active', 'normal', 'Apex Founder', 100, true, 38, 116200.0, 28.5, 250000.0, true, '2026-10-01 10:00:00', 5, '2026-10-01 10:00:00'),
  ('agent_1', 'Rajeshwar Sharma', 'agent@goldx.io', '+91 99887 76655', 'agent123', 'agent', 'GX-AG-7701', 'GX-AG-7701', '', '', 450.0, 1856.0, 2000.0, 2850.0, 'verified', 'active', 'normal', 'Gold Director', 96, true, 8, 28500.0, 22.4, 50000.0, true, '2026-10-10 11:30:00', 3, '2026-10-10 11:30:00'),
  ('agent_2', 'Meenakshi Iyer', 'meenakshi@goldx.io', '+91 98450 88220', 'agent123', 'agent', 'GX-AG-8822', 'GX-AG-8822', '', '', 1200.0, 4850.0, 5000.0, 6370.0, 'verified', 'active', 'normal', 'Platinum Ambassador', 98, true, 8, 63700.0, 26.8, 100000.0, true, '2026-10-08 09:15:00', 4, '2026-10-08 09:15:00'),
  ('agent_3', 'Dinesh Singhal', 'dinesh@goldx.io', '+91 98100 99330', 'agent123', 'agent', 'GX-AG-9933', 'GX-AG-9933', '', '', 300.0, 980.0, 1500.0, 980.0, 'verified', 'active', 'normal', 'Silver Supervisor', 92, true, 4, 9800.0, 18.0, 25000.0, true, '2026-10-18 14:00:00', 2, '2026-10-18 14:00:00'),
  ('agent_4', 'Vikram Malhotra', 'vikram@goldx.io', '+91 98111 22334', 'agent123', 'agent', 'GX-AG-1462', 'GX-AG-1462', '', '', 650.0, 1240.0, 3500.0, 1420.0, 'verified', 'active', 'normal', 'Gold Director', 94, true, 5, 14200.0, 20.5, 40000.0, true, '2026-10-22 10:15:00', 3, '2026-10-22 10:15:00'),
  ('agent_5', 'Ananya Sen', 'ananya.sen@goldx.io', '+91 98300 44556', 'agent123', 'agent', 'GX-AG-3310', 'GX-AG-3310', '', '', 100.0, 0.0, 500.0, 0.0, 'verified', 'active', 'normal', 'Bronze Leader', 90, true, 0, 0.0, 0.0, 15000.0, true, '2026-11-20 18:20:00', 1, '2026-11-20 18:20:00');

-- 3. Insert Investors under Rajeshwar Sharma (GX-AG-7701)
INSERT INTO users (id, name, email, phone, password, role, referral_code, referred_by, assigned_agent, deposit_wallet, earnings_wallet, total_invested, total_earned, kyc_status, status, risk_flag, rank, profile_score, is_activated, activated_at, current_level, created_at)
VALUES
  ('user_1', 'Amitabh Verma', 'user@goldx.io', '+91 91234 56789', 'user123', 'user', 'GX-USR-4019', 'GX-AG-7701', 'GX-AG-7701', 350.0, 842.0, 2600.0, 1142.0, 'verified', 'active', 'normal', 'Silver Member', 95, true, '2026-10-15 15:30:00', 1, '2026-10-15 12:00:00'),
  ('usr_rs_1', 'Sunita Kapoor', 'sunita.kapoor@gmail.com', '+91 98201 11223', 'user123', 'user', 'GX-USR-7711', 'GX-AG-7701', 'GX-AG-7701', 420.0, 680.0, 3500.0, 950.0, 'verified', 'active', 'normal', 'Gold Member', 92, true, '2026-10-20 11:00:00', 1, '2026-10-20 10:30:00'),
  ('usr_rs_2', 'Harish Chandran', 'h.chandran@outlook.com', '+91 98450 33445', 'user123', 'user', 'GX-USR-7712', 'GX-AG-7701', 'GX-AG-7701', 180.0, 390.0, 2000.0, 540.0, 'verified', 'active', 'normal', 'Silver Member', 88, true, '2026-10-28 14:15:00', 1, '2026-10-28 13:45:00'),
  ('usr_rs_3', 'Pradeep Tiwari', 'pradeep.tiwari@yahoo.com', '+91 97110 55667', 'user123', 'user', 'GX-USR-7713', 'GX-AG-7701', 'GX-AG-7701', 500.0, 780.0, 4000.0, 1080.0, 'verified', 'active', 'normal', 'Gold Member', 94, true, '2026-11-02 16:20:00', 1, '2026-11-02 15:50:00'),
  ('usr_rs_4', 'Ritu Singhania', 'ritu.s@gmail.com', '+91 99201 77889', 'user123', 'user', 'GX-USR-7714', 'GX-AG-7701', 'GX-AG-7701', 120.0, 210.0, 1500.0, 320.0, 'pending', 'active', 'normal', 'Bronze Member', 82, true, '2026-11-08 10:45:00', 1, '2026-11-08 10:15:00'),
  ('usr_rs_5', 'Alok Bhattacharya', 'alok.bhatt@hotmail.com', '+91 98330 99001', 'user123', 'user', 'GX-USR-7715', 'GX-AG-7701', 'GX-AG-7701', 250.0, 460.0, 2500.0, 680.0, 'verified', 'active', 'normal', 'Silver Member', 90, true, '2026-11-12 11:10:00', 1, '2026-11-12 10:40:00'),
  ('usr_rs_6', 'Vandana Joshi', 'vandana.joshi@gmail.com', '+91 98212 22334', 'user123', 'user', 'GX-USR-7716', 'GX-AG-7701', 'GX-AG-7701', 150.0, 190.0, 1200.0, 260.0, 'verified', 'active', 'normal', 'Bronze Member', 86, true, '2026-11-16 15:30:00', 1, '2026-11-16 15:00:00'),
  ('usr_rs_7', 'Sandeep Hegde', 'sandeep.h@yahoo.com', '+91 98451 44556', 'user123', 'user', 'GX-USR-7717', 'GX-AG-7701', 'GX-AG-7701', 90.0, 120.0, 800.0, 140.0, 'pending', 'active', 'normal', 'Bronze Member', 78, true, '2026-11-20 09:20:00', 1, '2026-11-20 09:00:00'),
  -- Level 2 under Amitabh Verma (GX-USR-4019)
  ('usr_rs_8', 'Karan Mehra', 'karan.mehra@outlook.com', '+91 98202 66778', 'user123', 'user', 'GX-USR-7721', 'GX-USR-4019', 'GX-AG-7701', 140.0, 240.0, 1500.0, 310.0, 'verified', 'active', 'normal', 'Bronze Member', 85, true, '2026-11-05 14:00:00', 2, '2026-11-05 13:30:00'),
  ('usr_rs_9', 'Nidhi Saxena', 'nidhi.saxena@gmail.com', '+91 98112 88990', 'user123', 'user', 'GX-USR-7722', 'GX-USR-4019', 'GX-AG-7701', 100.0, 160.0, 1000.0, 210.0, 'verified', 'active', 'normal', 'Bronze Member', 84, true, '2026-11-10 16:15:00', 2, '2026-11-10 15:45:00'),
  -- Level 2 under Sunita Kapoor (GX-USR-7711)
  ('usr_rs_10', 'Manish Goel', 'manish.goel@yahoo.com', '+91 98301 11335', 'user123', 'user', 'GX-USR-7723', 'GX-USR-7711', 'GX-AG-7701', 200.0, 380.0, 2500.0, 520.0, 'verified', 'active', 'normal', 'Silver Member', 89, true, '2026-11-14 11:40:00', 2, '2026-11-14 11:10:00'),
  ('usr_rs_11', 'Priya Nambiar', 'priya.nambiar@gmail.com', '+91 98452 33557', 'user123', 'user', 'GX-USR-7724', 'GX-USR-7711', 'GX-AG-7701', 110.0, 170.0, 1200.0, 220.0, 'verified', 'active', 'normal', 'Bronze Member', 83, true, '2026-11-18 13:25:00', 2, '2026-11-18 13:00:00');

-- 4. Insert Investors under Meenakshi Iyer (GX-AG-8822)
INSERT INTO users (id, name, email, phone, password, role, referral_code, referred_by, assigned_agent, deposit_wallet, earnings_wallet, total_invested, total_earned, kyc_status, status, risk_flag, rank, profile_score, is_activated, activated_at, current_level, created_at)
VALUES
  ('usr_mi_1', 'Rohit Singhania', 'rohit.s@gmail.com', '+91 98210 11223', 'user123', 'user', 'GX-USR-8811', 'GX-AG-8822', 'GX-AG-8822', 800.0, 1850.0, 12000.0, 2650.0, 'verified', 'active', 'normal', 'Gold Member', 96, true, '2026-10-12 11:00:00', 1, '2026-10-12 10:15:00'),
  ('usr_mi_2', 'Ananya Sharma', 'ananya.s@yahoo.com', '+91 97110 33445', 'user123', 'user', 'GX-USR-8812', 'GX-AG-8822', 'GX-AG-8822', 650.0, 1420.0, 10000.0, 2100.0, 'verified', 'active', 'normal', 'Gold Member', 94, true, '2026-10-18 14:15:00', 1, '2026-10-18 13:30:00'),
  ('usr_mi_3', 'Devendra Patil', 'dev.patil@outlook.com', '+91 99201 55667', 'user123', 'user', 'GX-USR-8813', 'GX-AG-8822', 'GX-AG-8822', 1200.0, 2250.0, 15000.0, 3200.0, 'verified', 'active', 'normal', 'Platinum Member', 98, true, '2026-10-25 10:00:00', 1, '2026-10-25 09:20:00'),
  ('usr_mi_4', 'Swati Deshmukh', 'swati.d@gmail.com', '+91 98330 77889', 'user123', 'user', 'GX-USR-8814', 'GX-AG-8822', 'GX-AG-8822', 350.0, 760.0, 5000.0, 1050.0, 'verified', 'active', 'normal', 'Silver Member', 90, true, '2026-11-01 16:30:00', 1, '2026-11-01 15:45:00'),
  ('usr_mi_5', 'Arvind Swaminathan', 'arvind.s@hotmail.com', '+91 98440 99001', 'user123', 'user', 'GX-USR-8815', 'GX-AG-8822', 'GX-AG-8822', 450.0, 980.0, 7500.0, 1480.0, 'verified', 'active', 'normal', 'Gold Member', 92, true, '2026-11-06 11:20:00', 1, '2026-11-06 10:50:00'),
  ('usr_mi_6', 'Geeta Agarwal', 'geeta.agarwal@gmail.com', '+91 98203 11447', 'user123', 'user', 'GX-USR-8816', 'GX-AG-8822', 'GX-AG-8822', 200.0, 480.0, 3500.0, 720.0, 'pending', 'active', 'normal', 'Silver Member', 85, true, '2026-11-10 14:40:00', 1, '2026-11-10 14:00:00'),
  ('usr_mi_7', 'Mahesh Kothari', 'mahesh.k@yahoo.com', '+91 98113 33669', 'user123', 'user', 'GX-USR-8817', 'GX-AG-8822', 'GX-AG-8822', 150.0, 290.0, 2000.0, 420.0, 'verified', 'active', 'normal', 'Bronze Member', 84, true, '2026-11-15 12:15:00', 1, '2026-11-15 11:30:00'),
  ('usr_mi_8', 'Shalini Pillai', 'shalini.p@gmail.com', '+91 98302 55881', 'user123', 'user', 'GX-USR-8818', 'GX-AG-8822', 'GX-AG-8822', 100.0, 160.0, 1200.0, 240.0, 'pending', 'active', 'normal', 'Bronze Member', 80, true, '2026-11-21 09:30:00', 1, '2026-11-21 09:00:00'),
  -- Level 2 under Rohit Singhania (GX-USR-8811)
  ('usr_mi_9', 'Deepak Chawla', 'deepak.c@gmail.com', '+91 98453 77003', 'user123', 'user', 'GX-USR-8821', 'GX-USR-8811', 'GX-AG-8822', 180.0, 380.0, 2500.0, 520.0, 'verified', 'active', 'normal', 'Silver Member', 88, true, '2026-10-28 15:00:00', 2, '2026-10-28 14:20:00'),
  ('usr_mi_10', 'Kavita Nair', 'kavita.nair@hotmail.com', '+91 98204 99225', 'user123', 'user', 'GX-USR-8822', 'GX-USR-8811', 'GX-AG-8822', 120.0, 210.0, 1500.0, 310.0, 'verified', 'active', 'normal', 'Bronze Member', 86, true, '2026-11-04 11:30:00', 2, '2026-11-04 10:45:00'),
  ('usr_mi_11', 'Tarun Grover', 'tarun.g@outlook.com', '+91 98114 11447', 'user123', 'user', 'GX-USR-8823', 'GX-USR-8811', 'GX-AG-8822', 80.0, 140.0, 1000.0, 190.0, 'verified', 'active', 'normal', 'Bronze Member', 82, true, '2026-11-09 13:40:00', 2, '2026-11-09 13:10:00'),
  -- Level 2 under Devendra Patil (GX-USR-8813)
  ('usr_mi_12', 'Bina Banerjee', 'bina.b@gmail.com', '+91 98303 33669', 'user123', 'user', 'GX-USR-8824', 'GX-USR-8813', 'GX-AG-8822', 110.0, 180.0, 1200.0, 230.0, 'verified', 'active', 'normal', 'Bronze Member', 84, true, '2026-11-12 16:15:00', 2, '2026-11-12 15:30:00'),
  ('usr_mi_13', 'Sanjay Venkatesh', 'sanjay.v@yahoo.com', '+91 98454 55881', 'user123', 'user', 'GX-USR-8825', 'GX-USR-8813', 'GX-AG-8822', 60.0, 110.0, 800.0, 150.0, 'verified', 'active', 'normal', 'Bronze Member', 80, true, '2026-11-17 10:20:00', 2, '2026-11-17 09:45:00'),
  ('usr_mi_14', 'Rekha Mahajan', 'rekha.m@gmail.com', '+91 98205 77003', 'user123', 'user', 'GX-USR-8826', 'GX-USR-8813', 'GX-AG-8822', 50.0, 80.0, 500.0, 95.0, 'verified', 'active', 'normal', 'Bronze Member', 79, true, '2026-11-22 11:00:00', 2, '2026-11-22 10:30:00');

-- 5. Insert Investors under Dinesh Singhal (GX-AG-9933)
INSERT INTO users (id, name, email, phone, password, role, referral_code, referred_by, assigned_agent, deposit_wallet, earnings_wallet, total_invested, total_earned, kyc_status, status, risk_flag, rank, profile_score, is_activated, activated_at, current_level, created_at)
VALUES
  ('usr_ds_1', 'Varun Tej', 'varun.tej@gmail.com', '+91 98115 99225', 'user123', 'user', 'GX-USR-9911', 'GX-AG-9933', 'GX-AG-9933', 300.0, 520.0, 3500.0, 750.0, 'verified', 'active', 'normal', 'Silver Member', 90, true, '2026-11-03 12:00:00', 1, '2026-11-03 11:20:00'),
  ('usr_ds_2', 'Shruti Haasan', 'shruti.h@yahoo.com', '+91 98304 11447', 'user123', 'user', 'GX-USR-9912', 'GX-AG-9933', 'GX-AG-9933', 220.0, 380.0, 2500.0, 510.0, 'verified', 'active', 'normal', 'Silver Member', 88, true, '2026-11-09 15:30:00', 1, '2026-11-09 14:50:00'),
  ('usr_ds_3', 'Naveen Patnaik', 'naveen.p@outlook.com', '+91 98455 33669', 'user123', 'user', 'GX-USR-9913', 'GX-AG-9933', 'GX-AG-9933', 150.0, 290.0, 2000.0, 420.0, 'pending', 'active', 'normal', 'Bronze Member', 82, true, '2026-11-14 10:15:00', 1, '2026-11-14 09:30:00'),
  ('usr_ds_4', 'Tanuja Sen', 'tanuja.sen@gmail.com', '+91 98206 55881', 'user123', 'user', 'GX-USR-9914', 'GX-AG-9933', 'GX-AG-9933', 90.0, 160.0, 1000.0, 210.0, 'verified', 'active', 'normal', 'Bronze Member', 80, true, '2026-11-19 14:00:00', 1, '2026-11-19 13:20:00'),
  -- Level 2 under Varun Tej (GX-USR-9911)
  ('usr_ds_5', 'Chetan Bhagat', 'chetan.b@gmail.com', '+91 98116 77003', 'user123', 'user', 'GX-USR-9921', 'GX-USR-9911', 'GX-AG-9933', 60.0, 90.0, 500.0, 110.0, 'verified', 'active', 'normal', 'Bronze Member', 78, true, '2026-11-16 11:30:00', 2, '2026-11-16 10:50:00'),
  ('usr_ds_6', 'Divya Dutta', 'divya.d@yahoo.com', '+91 98305 99225', 'user123', 'user', 'GX-USR-9922', 'GX-USR-9911', 'GX-AG-9933', 40.0, 60.0, 300.0, 70.0, 'verified', 'active', 'normal', 'Bronze Member', 76, true, '2026-11-21 16:45:00', 2, '2026-11-21 16:00:00');

-- 6. Insert Investors under Vikram Malhotra (GX-AG-1462)
INSERT INTO users (id, name, email, phone, password, role, referral_code, referred_by, assigned_agent, deposit_wallet, earnings_wallet, total_invested, total_earned, kyc_status, status, risk_flag, rank, profile_score, is_activated, activated_at, current_level, created_at)
VALUES
  ('usr_vm_1', 'Aditya Birla', 'aditya.birla@gmail.com', '+91 98456 11447', 'user123', 'user', 'GX-USR-1411', 'GX-AG-1462', 'GX-AG-1462', 450.0, 890.0, 5000.0, 1150.0, 'verified', 'active', 'normal', 'Gold Member', 94, true, '2026-11-01 10:00:00', 1, '2026-11-01 09:15:00'),
  ('usr_vm_2', 'Sneha Patel', 'sneha.patel@outlook.com', '+91 98207 33669', 'user123', 'user', 'GX-USR-1412', 'GX-AG-1462', 'GX-AG-1462', 320.0, 640.0, 4000.0, 890.0, 'verified', 'active', 'normal', 'Gold Member', 92, true, '2026-11-07 14:30:00', 1, '2026-11-07 13:45:00'),
  ('usr_vm_3', 'Rohan Kulkarni', 'rohan.k@yahoo.com', '+91 98117 55881', 'user123', 'user', 'GX-USR-1413', 'GX-AG-1462', 'GX-AG-1462', 200.0, 410.0, 2500.0, 540.0, 'verified', 'active', 'normal', 'Silver Member', 89, true, '2026-11-11 11:15:00', 1, '2026-11-11 10:30:00'),
  ('usr_vm_4', 'Farhan Akhtar', 'farhan.akhtar@yahoo.com', '+91 98306 77003', 'user123', 'user', 'GX-USR-1414', 'GX-AG-1462', 'GX-AG-1462', 150.0, 80.0, 1500.0, 80.0, 'pending', 'frozen', 'high_risk', 'Bronze Member', 45, false, '', 0, '2026-11-15 15:40:00'),
  ('usr_vm_5', 'Neha Sharma', 'neha.sharma@gmail.com', '+91 98457 99225', 'user123', 'user', 'GX-USR-1415', 'GX-AG-1462', 'GX-AG-1462', 120.0, 210.0, 1200.0, 260.0, 'pending', 'active', 'normal', 'Bronze Member', 83, true, '2026-11-20 12:20:00', 1, '2026-11-20 11:45:00'),
  -- Direct Unassigned Platform Enrollee (For Admin Users Unassigned filter testing)
  ('usr_direct_1', 'Suresh Menon', 'suresh.menon@outlook.com', '+91 98208 11447', 'user123', 'user', 'GX-USR-3301', '', '', 100.0, 150.0, 1000.0, 210.0, 'pending', 'active', 'medium_risk', 'Bronze Member', 75, true, '2026-11-21 09:15:00', 0, '2026-11-21 08:30:00');

-- 7. Seed USDT Fixed Deposit (FD) Plans (Min $100+: 3M 10%/mo, 6M 13.4%/mo, 12M 16.66%/mo) & Active FDs
DELETE FROM investment_plans;
INSERT INTO investment_plans (id, name, daily_roi, monthly_roi, tenure_days, min_amount, max_amount, category, description, compounding, popular, status)
VALUES
  ('plan_1', '3-Month USDT Fixed Deposit (FD)', 0.3333, 10.0, 90, 100.0, 50000.0, 'USDT FD · 10%/mo (3 Months)', '3-Month USDT Fixed Deposit ($100 minimum) earning 10% monthly interest (0.3333%/day), credited daily to your FD Wallet every day.', false, true, 'active'),
  ('plan_2', '6-Month USDT Fixed Deposit (FD)', 0.4467, 13.4, 180, 100.0, 100000.0, 'USDT FD · 13.4%/mo (6 Months)', '6-Month USDT Fixed Deposit ($100 minimum) earning 13.4% monthly interest (0.4467%/day), credited daily to your FD Wallet every day.', true, false, 'active'),
  ('plan_3', '12-Month USDT Fixed Deposit (FD)', 0.5553, 16.66, 360, 100.0, 250000.0, 'USDT FD · 16.66%/mo (12 Months)', '12-Month USDT Fixed Deposit ($100 minimum) earning 16.66% monthly interest (0.5553%/day), credited daily to your FD Wallet every day.', true, false, 'active');

INSERT INTO investments (id, cert_no, user_id, user_name, plan_id, plan_name, amount, daily_return, total_earned, start_date, maturity_date, status, days_left, gold_weight_gms, early_closeable)
VALUES
  ('INV-8801', 'GX-CERT-2026-8801-GOLD', 'user_1', 'Amitabh Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 500.0, 1.67, 62.70, '2026-10-15', '2027-01-13', 'active', 35, 0, true),
  ('INV-8802', 'GX-CERT-2026-8802-FD', 'user_1', 'Amitabh Verma', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 1000.0, 4.47, 122.50, '2026-10-20', '2027-04-18', 'active', 130, 0, false),
  ('INV-8803', 'GX-CERT-2026-8803-GOLD', 'user_1', 'Amitabh Verma', 'plan_1', '3-Month USDT Fixed Deposit (FD)', 1100.0, 3.67, 83.49, '2026-11-01', '2027-01-30', 'active', 52, 0, true),
  ('INV-7711', 'GX-CERT-2026-7711-CROWN', 'usr_rs_1', 'Sunita Kapoor', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 3500.0, 19.44, 490.00, '2026-10-20', '2027-10-15', 'active', 310, 0, false),
  ('INV-7712', 'GX-CERT-2026-7712-FD', 'usr_rs_2', 'Harish Chandran', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 2000.0, 8.93, 189.00, '2026-10-28', '2027-04-26', 'active', 138, 0, false),
  ('INV-7713', 'GX-CERT-2026-7713-CROWN', 'usr_rs_3', 'Pradeep Tiwari', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 4000.0, 22.21, 352.00, '2026-11-02', '2027-10-28', 'active', 323, 0, false),
  ('INV-8811', 'GX-CERT-2026-8811-CROWN', 'usr_mi_1', 'Rohit Singhania', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 12000.0, 66.64, 2064.00, '2026-10-12', '2027-10-07', 'active', 302, 0, false),
  ('INV-8812', 'GX-CERT-2026-8812-CROWN', 'usr_mi_2', 'Ananya Sharma', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 10000.0, 55.53, 1480.00, '2026-10-18', '2027-10-13', 'active', 308, 0, false),
  ('INV-8813', 'GX-CERT-2026-8813-CROWN', 'usr_mi_3', 'Devendra Patil', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 15000.0, 83.30, 1800.00, '2026-10-25', '2027-10-20', 'active', 315, 0, false),
  ('INV-8814', 'GX-CERT-2026-8814-FD', 'usr_mi_4', 'Swati Deshmukh', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 5000.0, 22.34, 402.50, '2026-11-01', '2027-04-30', 'active', 142, 0, false),
  ('INV-8815', 'GX-CERT-2026-8815-FD', 'usr_mi_5', 'Arvind Swaminathan', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 7500.0, 33.50, 472.50, '2026-11-06', '2027-05-05', 'active', 147, 0, false),
  ('INV-9911', 'GX-CERT-2026-9911-FD', 'usr_ds_1', 'Varun Tej', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 3500.0, 15.63, 257.25, '2026-11-03', '2027-05-02', 'active', 144, 0, false),
  ('INV-1411', 'GX-CERT-2026-1411-CROWN', 'usr_vm_1', 'Aditya Birla', 'plan_3', '12-Month USDT Fixed Deposit (FD)', 5000.0, 27.77, 460.00, '2026-11-01', '2027-10-27', 'active', 322, 0, false),
  ('INV-1412', 'GX-CERT-2026-1412-FD', 'usr_vm_2', 'Sneha Patel', 'plan_2', '6-Month USDT Fixed Deposit (FD)', 4000.0, 17.87, 238.00, '2026-11-07', '2027-05-06', 'active', 148, 0, false);

-- 8. Insert Real Commission Records
INSERT INTO commissions (id, agent_id, agent_name, from_user_id, from_user_name, level, investment_sum, percentage, earned_amount, created_at, status)
VALUES
  ('COMM-7701-1', 'GX-AG-7701', 'Rajeshwar Sharma', 'user_1', 'Amitabh Verma', 1, 2600.0, 10.0, 260.0, '2026-10-15 15:35:00', 'settled'),
  ('COMM-7701-2', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_1', 'Sunita Kapoor', 1, 3500.0, 10.0, 350.0, '2026-10-20 11:05:00', 'settled'),
  ('COMM-7701-3', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_2', 'Harish Chandran', 1, 2000.0, 10.0, 200.0, '2026-10-28 14:20:00', 'settled'),
  ('COMM-7701-4', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_3', 'Pradeep Tiwari', 1, 4000.0, 10.0, 400.0, '2026-11-02 16:25:00', 'settled'),
  ('COMM-7701-5', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_4', 'Ritu Singhania', 1, 1500.0, 10.0, 150.0, '2026-11-08 10:50:00', 'pending'),
  ('COMM-7701-6', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_5', 'Alok Bhattacharya', 1, 2500.0, 10.0, 250.0, '2026-11-12 11:15:00', 'pending'),
  ('COMM-7701-7', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_6', 'Vandana Joshi', 1, 1200.0, 10.0, 120.0, '2026-11-16 15:35:00', 'pending'),
  ('COMM-7701-8', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_7', 'Sandeep Hegde', 1, 800.0, 10.0, 80.0, '2026-11-20 09:25:00', 'pending'),
  -- Level 2 commissions for Rajeshwar Sharma
  ('COMM-7701-9', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_8', 'Karan Mehra', 2, 1500.0, 4.0, 60.0, '2026-11-05 14:05:00', 'settled'),
  ('COMM-7701-10', 'GX-AG-7701', 'Rajeshwar Sharma', 'usr_rs_10', 'Manish Goel', 2, 2500.0, 4.0, 100.0, '2026-11-14 11:45:00', 'pending'),
  -- Commissions for Meenakshi Iyer (GX-AG-8822)
  ('COMM-8822-1', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_1', 'Rohit Singhania', 1, 12000.0, 10.0, 1200.0, '2026-10-12 11:05:00', 'settled'),
  ('COMM-8822-2', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_2', 'Ananya Sharma', 1, 10000.0, 10.0, 1000.0, '2026-10-18 14:20:00', 'settled'),
  ('COMM-8822-3', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_3', 'Devendra Patil', 1, 15000.0, 10.0, 1500.0, '2026-10-25 10:05:00', 'settled'),
  ('COMM-8822-4', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_4', 'Swati Deshmukh', 1, 5000.0, 10.0, 500.0, '2026-11-01 16:35:00', 'settled'),
  ('COMM-8822-5', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_5', 'Arvind Swaminathan', 1, 7500.0, 10.0, 750.0, '2026-11-06 11:25:00', 'pending'),
  ('COMM-8822-6', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_6', 'Geeta Agarwal', 1, 3500.0, 10.0, 350.0, '2026-11-10 14:45:00', 'pending'),
  ('COMM-8822-7', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_7', 'Mahesh Kothari', 1, 2000.0, 10.0, 200.0, '2026-11-15 12:20:00', 'pending'),
  ('COMM-8822-8', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_8', 'Shalini Pillai', 1, 1200.0, 10.0, 120.0, '2026-11-21 09:35:00', 'pending'),
  -- Level 2 commissions for Meenakshi Iyer
  ('COMM-8822-9', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_9', 'Deepak Chawla', 2, 2500.0, 4.0, 100.0, '2026-10-28 15:05:00', 'settled'),
  ('COMM-8822-10', 'GX-AG-8822', 'Meenakshi Iyer', 'usr_mi_10', 'Kavita Nair', 2, 1500.0, 4.0, 60.0, '2026-11-04 11:35:00', 'settled'),
  -- Commissions for Dinesh Singhal (GX-AG-9933)
  ('COMM-9933-1', 'GX-AG-9933', 'Dinesh Singhal', 'usr_ds_1', 'Varun Tej', 1, 3500.0, 10.0, 350.0, '2026-11-03 12:05:00', 'settled'),
  ('COMM-9933-2', 'GX-AG-9933', 'Dinesh Singhal', 'usr_ds_2', 'Shruti Haasan', 1, 2500.0, 10.0, 250.0, '2026-11-09 15:35:00', 'settled'),
  ('COMM-9933-3', 'GX-AG-9933', 'Dinesh Singhal', 'usr_ds_3', 'Naveen Patnaik', 1, 2000.0, 10.0, 200.0, '2026-11-14 10:20:00', 'pending'),
  ('COMM-9933-4', 'GX-AG-9933', 'Dinesh Singhal', 'usr_ds_4', 'Tanuja Sen', 1, 1000.0, 10.0, 100.0, '2026-11-19 14:05:00', 'pending'),
  -- Commissions for Vikram Malhotra (GX-AG-1462)
  ('COMM-1462-1', 'GX-AG-1462', 'Vikram Malhotra', 'usr_vm_1', 'Aditya Birla', 1, 5000.0, 10.0, 500.0, '2026-11-01 10:05:00', 'settled'),
  ('COMM-1462-2', 'GX-AG-1462', 'Vikram Malhotra', 'usr_vm_2', 'Sneha Patel', 1, 4000.0, 10.0, 400.0, '2026-11-07 14:35:00', 'settled'),
  ('COMM-1462-3', 'GX-AG-1462', 'Vikram Malhotra', 'usr_vm_3', 'Rohan Kulkarni', 1, 2500.0, 10.0, 250.0, '2026-11-11 11:20:00', 'pending'),
  ('COMM-1462-4', 'GX-AG-1462', 'Vikram Malhotra', 'usr_vm_5', 'Neha Sharma', 1, 1200.0, 10.0, 120.0, '2026-11-20 12:25:00', 'pending');

-- 9. Insert Realistic Ledger Entries
INSERT INTO ledger_entries (id, date, user_id, user_name, type, description, debit, credit, balance, reference, category, status, agent_id)
VALUES
  ('LEDG-1001', '2026-10-15 12:05:00', 'user_1', 'Amitabh Verma', 'CRYPTO_DEPOSIT', 'USDT TRC20 Deposit Approved', 0, 1500.0, 1500.0, 'TXN-USDT-9941', 'DEPOSIT', 'settled', 'GX-AG-7701'),
  ('LEDG-1002', '2026-10-15 15:30:00', 'user_1', 'Amitabh Verma', 'INVESTMENT_PURCHASE', 'Allocated to Gold Daily Yield Pro', 500.0, 0, 1000.0, 'INV-8801', 'INVESTMENT', 'settled', 'GX-AG-7701'),
  ('LEDG-1003', '2026-10-20 10:45:00', 'user_1', 'Amitabh Verma', 'CRYPTO_DEPOSIT', 'USDT BEP20 Deposit Approved', 0, 1000.0, 2000.0, 'TXN-USDT-9942', 'DEPOSIT', 'settled', 'GX-AG-7701'),
  ('LEDG-1004', '2026-10-20 11:00:00', 'user_1', 'Amitabh Verma', 'INVESTMENT_PURCHASE', 'Allocated to Forex Compound Matrix', 1000.0, 0, 1000.0, 'INV-8802', 'INVESTMENT', 'settled', 'GX-AG-7701'),
  ('LEDG-1005', '2026-10-25 10:00:00', 'agent_1', 'Rajeshwar Sharma', 'COMMISSION_SETTLEMENT', 'Direct Referral Payouts Disbursed to Earnings Wallet', 0, 810.0, 1856.0, 'SETTLE-20261025-GXAG7701-1120', 'COMMISSION', 'settled', 'GX-AG-7701'),
  ('LEDG-1006', '2026-10-28 11:30:00', 'agent_2', 'Meenakshi Iyer', 'COMMISSION_SETTLEMENT', 'Level 1 Leadership Overrides Credited', 0, 3700.0, 4850.0, 'SETTLE-20261028-GXAG8822-4412', 'COMMISSION', 'settled', 'GX-AG-8822');

-- 10. Insert Demo Bank Account for user_1 and agent_1
INSERT INTO bank_accounts (id, user_id, bank_name, account_holder, account_no, ifsc, is_primary, is_verified)
VALUES
  ('BANK-1', 'user_1', 'HDFC Bank Ltd', 'Amitabh Verma', '50100234918231', 'HDFC0000128', true, true),
  ('BANK-2', 'agent_1', 'State Bank of India', 'Rajeshwar Sharma', '309918273645', 'SBIN0004521', true, true),
  ('BANK-3', 'agent_2', 'ICICI Bank Ltd', 'Meenakshi Iyer', '001105029384', 'ICIC0000011', true, true);

-- 11. Insert KYC Requests for Verified and Pending Users
INSERT INTO kyc_requests (id, user_id, user_name, user_email, user_role, document_type, document_no, pan_no, document_url, status, remarks, submitted_at)
VALUES
  ('KYC-1', 'user_1', 'Amitabh Verma', 'user@goldx.io', 'agent', 'Aadhaar Card', '9123-4567-8901', 'ABCDE1234F', '/uploads/kyc/user_1_aadhaar.pdf', 'verified', 'Biometrics & PAN verified via NSDL API', '2026-10-15 13:00:00'),
  ('KYC-2', 'agent_1', 'Rajeshwar Sharma', 'agent@goldx.io', 'agent', 'Passport', 'Z9823145', 'FGHIJ5678K', '/uploads/kyc/agent_1_passport.pdf', 'verified', 'Verified partner leader identity', '2026-10-10 12:00:00'),
  ('KYC-3', 'agent_2', 'Meenakshi Iyer', 'meenakshi@goldx.io', 'agent', 'Aadhaar Card', '9845-0882-2011', 'KLMNO9012P', '/uploads/kyc/agent_2_aadhaar.pdf', 'verified', 'Corporate partner KYC verified', '2026-10-08 10:00:00'),
  ('KYC-4', 'usr_rs_4', 'Ritu Singhania', 'ritu.s@gmail.com', 'agent', 'Aadhaar Card', '9920-1778-8902', 'PQRST3456Q', '/uploads/kyc/usr_rs_4_aadhaar.pdf', 'pending', 'Document under manual compliance verification', '2026-11-08 10:30:00'),
  ('KYC-5', 'usr_mi_6', 'Geeta Agarwal', 'geeta.agarwal@gmail.com', 'agent', 'PAN Card', 'UVWXY7890R', 'UVWXY7890R', '/uploads/kyc/usr_mi_6_pan.pdf', 'pending', 'PAN verification in progress with ITD gateway', '2026-11-10 14:20:00');

COMMIT;
