import json
import time
import urllib.error
import urllib.request

BASE = "http://localhost:5173/api"
TS = int(time.time())


def req(method, path, body=None, token=None):
    url = f"{BASE}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            parsed = json.loads(raw) if raw else {}
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def ok_msg(checks, domain, label, detail=""):
    checks.append((domain, label, "PASS", detail))
    print(f"  [PASS] [{domain}] {label}" + (f" ({detail})" if detail else ""))


def fail_msg(checks, domain, label, detail=""):
    checks.append((domain, label, "FAIL", detail))
    print(f"  [FAIL] [{domain}] {label}" + (f" ({detail})" if detail else ""))


def check_eq(checks, domain, label, actual, expected, detail=""):
    if actual == expected:
        ok_msg(checks, domain, label, detail)
        return True
    fail_msg(checks, domain, label, f"expected {expected!r}, got {actual!r}" + (f" | {detail}" if detail else ""))
    return False


def check_in(checks, domain, label, actual, allowed, detail=""):
    if actual in allowed:
        ok_msg(checks, domain, label, detail)
        return True
    fail_msg(checks, domain, label, f"expected one of {allowed!r}, got {actual!r}" + (f" | {detail}" if detail else ""))
    return False


def check_true(checks, domain, label, cond, detail=""):
    if cond:
        ok_msg(checks, domain, label, detail)
        return True
    fail_msg(checks, domain, label, detail or "assertion false")
    return False


def check_approx(checks, domain, label, actual, expected, detail=""):
    if abs(float(actual) - float(expected)) <= 0.02:
        ok_msg(checks, domain, label, f"{actual} == {expected}" + (f" | {detail}" if detail else ""))
        return True
    fail_msg(checks, domain, label, f"expected ~{expected}, got {actual}" + (f" | {detail}" if detail else ""))
    return False


def main():
    checks = []
    print(f"=== GoldFX Full-Platform Implicit State Verification (TS={TS}) ===\n")

    # ---------------------------------------------------------
    # DOMAIN A: Auth, Public Routes, Security & Session Revoke
    # ---------------------------------------------------------
    st, health = req("GET", "/health")
    check_true(checks, "Auth/Public", "Health endpoint UP", st == 200 and health.get("status") == "UP")

    st, cms = req("GET", "/cms")
    check_eq(checks, "Auth/Public", "Public CMS readable without auth", st, 200)

    st, _ = req("GET", "/user/stats")
    check_eq(checks, "Auth/Public", "Protected route rejects missing bearer token", st, 401)

    st, _ = req("GET", "/user/stats", token="invalid.token.here")
    check_eq(checks, "Auth/Public", "Protected route rejects forged token", st, 401)

    st, adm = req("POST", "/auth/login", {"email": "admin@goldx.io", "password": "admin123"})
    check_eq(checks, "Auth/Public", "Admin demo login", st, 200)
    adm_tok = adm["token"]

    st, ag_demo = req("POST", "/auth/login", {"email": "agent@goldx.io", "password": "agent123"})
    check_eq(checks, "Auth/Public", "Agent demo login", st, 200)
    ag_demo_tok = ag_demo["token"]

    st, bad_pw = req("POST", "/auth/login", {"email": "admin@goldx.io", "password": "wrongpassword"})
    check_eq(checks, "Auth/Public", "Wrong password rejected", st, 401)

    st, disp_reg = req("POST", "/auth/register", {
        "name": "Disposable User",
        "email": f"audit_{TS}@mailinator.com",
        "password": "user123",
        "role": "user"
    })
    check_eq(checks, "Auth/Public", "Disposable email domain blocked on registration", st, 400)

    st, spoof_role = req("POST", "/auth/register", {
        "name": "Spoof Admin",
        "email": f"audit_spoof_{TS}@example.com",
        "password": "user123",
        "role": "admin"
    })
    check_eq(checks, "Auth/Public", "Self-registering as admin blocked", st, 400)

    # Create isolated test Agent (active + activated)
    st, ag_created = req("POST", "/admin/agents", {
        "name": f"Audit Agent {TS}",
        "email": f"audit_ag_{TS}@example.com",
        "password": "agent123",
        "phone": "+91 90000 10001"
    }, token=adm_tok)
    check_eq(checks, "Referral/Agent", "Admin creates isolated test agent", st, 201)
    check_true(checks, "Referral/Agent", "Admin-created agent initializes activated + GX-AG code",
               bool(ag_created.get("isActivated")) and str(ag_created.get("agentId", "")).startswith("GX-AG-"))
    st, ag_login = req("POST", "/auth/login", {"email": f"audit_ag_{TS}@example.com", "password": "agent123"})
    check_eq(checks, "Referral/Agent", "Newly created agent can sign in", st, 200)
    ag_tok = ag_login["token"]
    ag_code = ag_login["user"]["agentId"]
    ag_id = ag_login["user"]["id"]

    # Create isolated organic user for password / session revocation / preferences / 2FA
    st, u_sec_reg = req("POST", "/auth/register", {
        "name": f"Audit SecUser {TS}",
        "email": f"audit_sec_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": ""
    })
    check_in(checks, "Referral/Signup", "Empty referral code creates organic user", st, (200, 201))
    u_sec = u_sec_reg["user"]
    u_sec_tok = u_sec_reg["token"]
    check_true(checks, "Referral/Signup", "Organic user has empty referredBy & assignedAgent",
               not u_sec.get("referredBy") and not u_sec.get("assignedAgent"))

    # Password change + verify old fails + old token revoked + new succeeds
    st, _ = req("POST", "/user/password", {"currentPassword": "user123", "newPassword": "newpass123"}, token=u_sec_tok)
    check_eq(checks, "Auth/Security", "User password change succeeds", st, 200)
    st, _ = req("GET", "/user/stats", token=u_sec_tok)
    check_eq(checks, "Auth/Security", "Pre-password-change token revoked immediately", st, 401)
    st, _ = req("POST", "/auth/login", {"email": u_sec["email"], "password": "user123"})
    check_eq(checks, "Auth/Security", "Old password fails after change", st, 401)
    st, u_sec_relogin = req("POST", "/auth/login", {"email": u_sec["email"], "password": "newpass123"})
    check_eq(checks, "Auth/Security", "New password login succeeds", st, 200)
    u_sec_tok2 = u_sec_relogin["token"]

    # 2FA & Preferences
    st, twofa = req("PUT", "/user/2fa", {"enabled": True}, token=u_sec_tok2)
    check_eq(checks, "Auth/Security", "User 2FA toggle persists", st, 200)
    st, prefs = req("PUT", "/user/preferences", {"emailAlerts": False, "theme": "dark"}, token=u_sec_tok2)
    check_eq(checks, "Auth/Security", "User preferences update", st, 200)

    # Freeze user -> active token revoked & login blocked -> unfreeze restores login
    st, _ = req("PUT", f"/users/{u_sec['id']}/status", {"status": "frozen"}, token=adm_tok)
    check_eq(checks, "Auth/Security", "Admin freezes user account", st, 200)
    st, _ = req("GET", "/user/stats", token=u_sec_tok2)
    check_eq(checks, "Auth/Security", "Frozen user's existing bearer token immediately revoked", st, 401)
    st, _ = req("POST", "/auth/login", {"email": u_sec["email"], "password": "newpass123"})
    check_eq(checks, "Auth/Security", "Frozen user login rejected with 403", st, 403)

    # Frozen sponsor referral rejected
    st, _ = req("POST", "/auth/register", {
        "name": "Under Frozen",
        "email": f"audit_uf_{TS}@example.com",
        "password": "user123",
        "referralCode": u_sec["referralCode"]
    })
    check_eq(checks, "Referral/Signup", "Frozen sponsor referral code rejected on registration", st, 400)

    st, _ = req("POST", "/auth/register", {
        "name": "Bad Ref",
        "email": f"audit_br_{TS}@example.com",
        "password": "user123",
        "referralCode": "GX-BAD-9999"
    })
    check_eq(checks, "Referral/Signup", "Non-existent referral code rejected on registration", st, 400)

    # ---------------------------------------------------------
    # DOMAIN F (setup): Multi-Tier Referral Chain L1 -> L2 -> L3
    # ---------------------------------------------------------
    st, camps = req("GET", "/agent/campaigns", token=ag_demo_tok)
    camp_id = camps[0]["id"] if camps else ""
    camp_before = int(camps[0].get("signups", 0)) if camps else 0

    st, l1_reg = req("POST", "/auth/register", {
        "name": f"Audit L1 {TS}",
        "email": f"audit_l1_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": ag_code,
        "campaign": camp_id
    })
    check_in(checks, "Referral/Signup", "Agent referral + ?camp= signup succeeds", st, (200, 201))
    l1, l1_tok = l1_reg["user"], l1_reg["token"]
    check_true(checks, "Referral/Signup", "L1 referredBy & assignedAgent match Agent",
               l1.get("referredBy") == ag_code and l1.get("assignedAgent") == ag_code)

    if camp_id:
        st, camps2 = req("GET", "/agent/campaigns", token=ag_demo_tok)
        c_after = [c for c in camps2 if c["id"] == camp_id][0]
        check_eq(checks, "Referral/Campaign", "Campaign ?camp= signup counter incremented", int(c_after.get("signups", 0)), camp_before + 1)

    st, l2_reg = req("POST", "/auth/register", {
        "name": f"Audit L2 {TS}",
        "email": f"audit_l2_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": l1["referralCode"]
    })
    l2, l2_tok = l2_reg["user"], l2_reg["token"]
    check_true(checks, "Referral/Chain", "User-to-User L2 inherits L1's assignedAgent",
               l2.get("referredBy") == l1["referralCode"] and l2.get("assignedAgent") == ag_code)

    st, l3_reg = req("POST", "/auth/register", {
        "name": f"Audit L3 {TS}",
        "email": f"audit_l3_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": l2["referralCode"]
    })
    l3, l3_tok = l3_reg["user"], l3_reg["token"]
    check_true(checks, "Referral/Chain", "User-to-User L3 inherits root assignedAgent",
               l3.get("referredBy") == l2["referralCode"] and l3.get("assignedAgent") == ag_code)

    # RBAC & Privacy Checks (2-role architecture: admin + unified agent)
    st, l1_users = req("GET", "/users", token=l1_tok)
    l1_user_ids = {u["id"] for u in (l1_users or [])}
    check_true(checks, "RBAC/Privacy", "Partner GET /users returns only own downline (L2, L3) & excludes unrelated users",
               st == 200 and {l2["id"], l3["id"]}.issubset(l1_user_ids) and u_sec["id"] not in l1_user_ids)
    st, _ = req("GET", "/admin/stats", token=l1_tok)
    check_eq(checks, "RBAC/Privacy", "Partner blocked from GET /admin/stats (403)", st, 403)
    st, _ = req("GET", "/admin/stats", token=ag_tok)
    check_eq(checks, "RBAC/Privacy", "Partner Leader blocked from GET /admin/stats (403)", st, 403)
    st, _ = req("POST", "/deposits", {"amount": 100, "method": "Direct Top-Up (No Gateway)", "instantCredit": True}, token=adm_tok)
    check_eq(checks, "RBAC/Privacy", "Admin blocked from creating personal member deposit (403)", st, 403)

    st, l1_refs = req("GET", "/user/referrals", token=l1_tok)
    l1_ref_map = {r["id"]: r for r in (l1_refs or [])}
    check_true(checks, "RBAC/Privacy", "GET /user/referrals returns sanitized L1 (L2) + L2 (L3) without secrets",
               st == 200 and l1_ref_map.get(l2["id"], {}).get("level") == 1
               and l1_ref_map.get(l3["id"], {}).get("level") == 2
               and "password" not in l1_ref_map.get(l2["id"], {})
               and "depositWallet" not in l1_ref_map.get(l2["id"], {}))

    st, ag_users = req("GET", "/users", token=ag_tok)
    ag_user_ids = {u["id"] for u in (ag_users or [])}
    check_true(checks, "Referral/Agent", "Agent GET /users returns full multi-tier downline (L1, L2, L3) & excludes unrelated users",
               st == 200 and {l1["id"], l2["id"], l3["id"]}.issubset(ag_user_ids) and u_sec["id"] not in ag_user_ids)

    # ---------------------------------------------------------
    # DOMAIN C: Deposits (Crypto BEP-20 / TRC-20, Bank Toggle Guard, Duplicate UTR, Rejection, Instant Top-Up)
    # ---------------------------------------------------------
    st, _ = req("POST", "/deposits", {"amount": -50, "method": "USDT (BEP20)", "referenceUtr": f"NEG-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Negative deposit rejected", st, 400)

    st, _ = req("POST", "/deposits", {"amount": 5, "method": "USDT (TRC20)", "referenceUtr": f"MIN-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Below minDeposit rejected", st, 400)

    st, min_act = req("POST", "/deposits", {"amount": 50, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"ACT50-{TS}"}, token=l1_tok)
    check_true(checks, "Deposits", "Unactivated new account deposit below 100 USDT (50 USDT) rejected (400)",
               st == 400 and bool(min_act.get("needsActivation")))

    # When Admin Bank Toggle is OFF, fiat UPI/Bank deposits are rejected (403)
    st, _ = req("POST", "/deposits", {"amount": 500, "method": "UPI", "referenceUtr": f"FIAT-BLOCK-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Fiat UPI deposit blocked (403) when bank toggle is OFF", st, 403)

    # Pending crypto USDT (BEP20) deposit + spoofed userId test + duplicate UTR + reject
    st, dep_pend = req("POST", "/deposits", {
        "userId": "user_1",
        "amount": 500,
        "method": "USDT (BEP20)",
        "referenceUtr": f"PEND-{TS}"
    }, token=l1_tok)
    check_eq(checks, "Deposits", "Pending USDT BEP-20 deposit created", st, 201)
    check_eq(checks, "RBAC/Spoof", "Deposit userId forced to authenticated caller", dep_pend.get("userId"), l1["id"])
    check_eq(checks, "Deposits", "Pending USDT deposit starts pending without crediting wallet", dep_pend.get("status"), "pending")

    st, _ = req("POST", "/deposits", {"amount": 500, "method": "USDT (BEP20)", "referenceUtr": f"PEND-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Duplicate referenceUtr rejected with 409", st, 409)

    st, dep_rej = req("PUT", f"/admin/deposits/{dep_pend['id']}/status", {"status": "rejected"}, token=adm_tok)
    check_eq(checks, "Deposits", "Admin rejects pending deposit", st, 200)
    st, _ = req("PUT", f"/admin/deposits/{dep_pend['id']}/status", {"status": "approved"}, token=adm_tok)
    check_eq(checks, "Deposits", "Rejected deposit cannot be re-approved (409)", st, 409)

    st, l1_st_check = req("GET", "/user/stats", token=l1_tok)
    check_approx(checks, "Deposits", "Rejected deposit leaves depositWallet at 0.00", l1_st_check["depositWallet"], 0.0)

    # Pending USDT (TRC20) -> Approve once -> Double approve blocked
    st, dep_app = req("POST", "/deposits", {"amount": 200, "method": "USDT (TRC20)", "referenceUtr": f"APP-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Second pending USDT TRC-20 deposit created", st, 201)
    st, _ = req("PUT", f"/admin/deposits/{dep_app['id']}/status", {"status": "approved"}, token=adm_tok)
    check_eq(checks, "Deposits", "Admin approves pending deposit", st, 200)
    st, _ = req("PUT", f"/admin/deposits/{dep_app['id']}/status", {"status": "approved"}, token=adm_tok)
    check_eq(checks, "Deposits", "Double approval of deposit rejected (409)", st, 409)

    # Instant No-Gateway Direct Top-Up
    st, dep_inst = req("POST", "/deposits", {
        "amount": 200,
        "method": "Direct Top-Up (No Gateway)",
        "instantCredit": True,
        "referenceUtr": f"INST-L2-{TS}"
    }, token=l2_tok)
    check_eq(checks, "Deposits", "No-Gateway Instant Top-Up approved immediately", st, 201)
    check_eq(checks, "Deposits", "Instant Top-Up status == approved", dep_inst.get("status"), "approved")

    # ---------------------------------------------------------
    # DOMAIN D & E: Zero-Fee $100 Qualifying Activation & Investment Lifecycle
    # ---------------------------------------------------------
    st, plans = req("GET", "/plans", token=l3_tok)
    plan_small = next((p for p in plans if float(p.get("minAmount", 0)) < 100), plans[0])
    plan = next((p for p in plans if float(p.get("minAmount", 0)) <= 1000 <= float(p.get("maxAmount", 0))), plans[0])
    inv_amt = min(float(plan.get("maxAmount", 500)), max(float(plan.get("minAmount", 100)), 1000.0))

    # Insufficient balance for activation & <100 invest check using fresh unactivated user
    st, low_reg = req("POST", "/auth/register", {
        "name": f"Audit LowBal {TS}",
        "email": f"audit_low_{TS}@example.com",
        "password": "user123",
        "referralCode": ag_code
    })
    low_user, low_tok = low_reg["user"], low_reg["token"]
    st, _ = req("POST", "/user/activate-id", {}, token=low_tok)
    check_eq(checks, "Activation", "Activation with 0 balance blocked (400)", st, 400)

    st, block_inv = req("POST", "/investments", {"planId": plan_small["id"], "amount": float(plan_small.get("minAmount", 50))}, token=low_tok)
    check_true(checks, "Activation/Invest", "Unactivated user blocked from <100 USDT investment",
               st == 400 and bool(block_inv.get("needsActivation")))

    # L1 & L2 auto-activated via >=100 qualifying deposit with ZERO extra fee deducted
    st, l1_st1 = req("GET", "/user/stats", token=l1_tok)
    st, l2_st1 = req("GET", "/user/stats", token=l2_tok)
    check_true(checks, "Activation", "L1 auto-activated by 200 USDT approved deposit with 0 fee deducted",
               bool(l1_st1["user"].get("isActivated")) and abs(float(l1_st1["depositWallet"]) - 200.0) < 0.01)
    check_true(checks, "Activation", "L2 auto-activated by 200 USDT instant deposit with 0 fee deducted",
               bool(l2_st1["user"].get("isActivated")) and abs(float(l2_st1["depositWallet"]) - 200.0) < 0.01)

    st, dep_post_act = req("POST", "/deposits", {"amount": 50, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"POSTACT50-{TS}"}, token=l1_tok)
    check_eq(checks, "Deposits", "Activated account allows regular <100 deposit (50 USDT >= minDeposit 10)", st, 201)
    st, _ = req("POST", "/user/activate-id", {}, token=l1_tok)
    check_eq(checks, "Activation", "Duplicate L1 activation blocked (400)", st, 400)

    # Top up L3 (1500 USDT) -> auto-activates cleanly with full 1500 available
    st, _ = req("POST", "/deposits", {
        "amount": 1500,
        "method": "Direct Top-Up (No Gateway)",
        "instantCredit": True,
        "referenceUtr": f"INST-L3-{TS}"
    }, token=l3_tok)
    st, l3_pre = req("GET", "/user/stats", token=l3_tok)
    check_true(checks, "Activation", "L3 auto-activated by 1500 USDT deposit with full balance kept",
               bool(l3_pre["user"].get("isActivated")) and abs(float(l3_pre["depositWallet"]) - 1500.0) < 0.01)

    # Investment validation bounds
    st, _ = req("POST", "/investments", {"planId": plan["id"], "amount": 1}, token=l3_tok)
    check_eq(checks, "Investments", "Investment below plan minAmount rejected", st, 400)
    st, _ = req("POST", "/investments", {"planId": plan["id"], "amount": 999999}, token=l3_tok)
    check_eq(checks, "Investments", "Investment exceeding wallet/max rejected", st, 400)

    # Valid L3 investment (1000 USDT) -> multi-tier commissions: L2 +8% (80), L1 +4% (40), Agent +2% (20)
    l3_dep_pre = float(l3_pre["depositWallet"])
    st, inv = req("POST", "/investments", {"planId": plan["id"], "amount": inv_amt}, token=l3_tok)
    check_eq(checks, "Investments", f"Activated L3 creates {inv_amt} USDT investment", st, 201)

    st, l3_st_post_inv = req("GET", "/user/stats", token=l3_tok)
    check_approx(checks, "Investments", "Investment deducts principal from L3 depositWallet", l3_st_post_inv["depositWallet"], l3_dep_pre - inv_amt)
    check_approx(checks, "Investments", "Investment increments L3 totalInvested", l3_st_post_inv["totalInvested"], inv_amt)

    # Public certificate verify
    cert_no = inv.get("certNo")
    st, cert_res = req("GET", f"/verify/{cert_no}")
    check_true(checks, "Investments", "Public certificate verification endpoint resolves certNo",
               st == 200 and cert_res.get("valid") is True)

    # Multi-tier commissions math verification
    st, l2_st2 = req("GET", "/user/stats", token=l2_tok)
    st, l1_st2 = req("GET", "/user/stats", token=l1_tok)
    st, ag_st2 = req("GET", "/user/stats", token=ag_tok)
    check_approx(checks, "Referral/Commissions", "L2 earns L1 8% override", float(l2_st2["earningsWallet"]), inv_amt * 0.08)
    check_approx(checks, "Referral/Commissions", "L1 earns L2 4% override", float(l1_st2["earningsWallet"]), inv_amt * 0.04)
    check_approx(checks, "Referral/Commissions", "Agent earns L3 2% override", float(ag_st2["earningsWallet"]), inv_amt * 0.02)

    # No double settlement
    st, settle = req("POST", f"/admin/agents/{ag_id}/settle", {}, token=adm_tok)
    check_true(checks, "Referral/Commissions", "Admin settle skips auto-settled commissions (0 double payout)",
               st == 200 and int(settle.get("settled", -1)) == 0)

    # Unactivated upline skipped while higher active Agent still earns L2 4%
    st, unact_child_reg = req("POST", "/auth/register", {
        "name": f"Audit ChildUnact {TS}",
        "email": f"audit_cu_{TS}@example.com",
        "password": "user123",
        "referralCode": low_user["referralCode"]
    })
    cu_tok = unact_child_reg["token"]
    req("POST", "/deposits", {"amount": inv_amt + 200, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"INST-CU-{TS}"}, token=cu_tok)
    req("POST", "/investments", {"planId": plan["id"], "amount": inv_amt}, token=cu_tok)

    st, low_st = req("GET", "/user/stats", token=low_tok)
    st, ag_st3 = req("GET", "/user/stats", token=ag_tok)
    check_approx(checks, "Referral/ActivationGate", "Unactivated sponsor skipped for activation & investment payouts", low_st["earningsWallet"], 0.0)
    check_approx(checks, "Referral/ActivationGate", "Active L2 Agent above unactivated L1 still earns 4% override",
                 float(ag_st3["earningsWallet"]) - float(ag_st2["earningsWallet"]), inv_amt * 0.04)

    # Cyclic referral loop prevention
    st, _ = req("PUT", f"/users/{l1['id']}/reassign", {"newAgentId": l3["referralCode"]}, token=adm_tok)
    check_eq(checks, "Referral/Integrity", "Reassigning upline to descendant blocked (400)", st, 400)
    st, _ = req("PUT", f"/users/{l1['id']}/reassign", {"newAgentId": l1["referralCode"]}, token=adm_tok)
    check_eq(checks, "Referral/Integrity", "Self-reassignment blocked (400)", st, 400)

    # Cross-user early close forbidden + own early close works + double close blocked
    st, _ = req("POST", "/investments/early-close", {"investmentId": inv["id"]}, token=l1_tok)
    check_in(checks, "Investments", "Other user cannot early-close L3's investment", st, (403, 404))

    # Daily ROI / Passive trigger check before early-close
    st, l3_before_roi = req("GET", "/user/stats", token=l3_tok)
    st, roi_res = req("POST", "/admin/automation/trigger", {"job": "daily_roi"}, token=adm_tok)
    check_eq(checks, "Investments/ROI", "Admin triggers daily_roi automation", st, 200)
    st, l3_after_roi = req("GET", "/user/stats", token=l3_tok)
    expected_roi = round(inv_amt * float(plan.get("dailyRoi", 0.33)) / 100.0, 2)
    check_approx(checks, "Investments/ROI", "L3 receives daily ROI credit in earningsWallet",
                 float(l3_after_roi["earningsWallet"]) - float(l3_before_roi["earningsWallet"]), expected_roi)

    st, ec = req("POST", "/investments/early-close", {"investmentId": inv["id"]}, token=l3_tok)
    check_eq(checks, "Investments", "Owner early-closes active investment", st, 200)
    st, _ = req("POST", "/investments/early-close", {"investmentId": inv["id"]}, token=l3_tok)
    check_in(checks, "Investments", "Already closed investment cannot be early-closed twice", st, (400, 409))
    st, l3_after_ec = req("GET", "/user/stats", token=l3_tok)
    check_true(checks, "Investments", "Early close refunds net principal to depositWallet",
               float(l3_after_ec["depositWallet"]) > float(l3_before_roi["depositWallet"]))

    # Level upgrade check (need level config or sufficient wallet)
    st, upg = req("POST", "/user/upgrade-level", {}, token=l3_tok)
    check_in(checks, "EarningsHub", "User upgrade-level endpoint executes with balance/rank enforcement", st, (200, 400), str(upg.get("message") or upg.get("error") or ""))

    # ---------------------------------------------------------
    # DOMAIN G: Bank Toggle, KYC, & Withdrawals (Crypto BEP-20/TRC-20 + Bank Toggle + Escrow Refund)
    # ---------------------------------------------------------
    # Verify bank account add & fiat withdrawal blocked (403) while bankAccountEnabled is False
    st, _ = req("POST", "/user/bank-accounts", {
        "bankName": "HDFC Bank",
        "accountNo": f"501000{TS % 100000}",
        "ifsc": "HDFC0001234",
        "accountHolder": l2["name"]
    }, token=l2_tok)
    check_eq(checks, "Banking", "User bank account linking blocked (403) when toggle is OFF", st, 403)

    # Toggle bankAccountEnabled ON via Admin /gateway, test linking, then restore OFF
    _, gw_orig = req("GET", "/gateway", token=adm_tok)
    gw_enabled = dict(gw_orig or {})
    gw_enabled["bankAccountEnabled"] = True
    st, _ = req("PUT", "/gateway", gw_enabled, token=adm_tok)
    check_eq(checks, "Banking", "Admin enables Bank Account toggle in Settings", st, 200)

    st, bank = req("POST", "/user/bank-accounts", {
        "bankName": "HDFC Bank",
        "accountNo": f"501000{TS % 100000}",
        "ifsc": "HDFC0001234",
        "accountHolder": l2["name"]
    }, token=l2_tok)
    check_eq(checks, "Banking", "User adds bank account when toggle is ON", st, 201)

    req("PUT", "/gateway", gw_orig or {}, token=adm_tok)

    # Withdrawal bounds & KYC gating (Crypto BEP-20 & TRC-20)
    st, l2_pre_wth = req("GET", "/user/stats", token=l2_tok)
    l2_earn_before = float(l2_pre_wth["earningsWallet"])

    st, _ = req("POST", "/withdrawals", {"amount": -10, "method": "USDT (BEP-20)", "accountNo": "0x9812A9cB4804B67aFc0e854497eDeF570B16D14c"}, token=l2_tok)
    check_eq(checks, "Withdrawals", "Negative withdrawal rejected", st, 400)

    st, _ = req("POST", "/withdrawals", {"amount": l2_earn_before + 500, "method": "USDT (TRC-20)", "accountNo": "TGoLdFx999Br1nksZ9FineUSDT2026VaultX"}, token=l2_tok)
    check_eq(checks, "Withdrawals", "Withdrawal exceeding earningsWallet rejected", st, 400)

    st, _ = req("POST", "/withdrawals", {"amount": 25.0, "method": "UPI", "upiId": "l2@upi"}, token=l2_tok)
    check_eq(checks, "Withdrawals", "Fiat UPI withdrawal blocked (403) when toggle is OFF", st, 403)

    # KYC submission & Admin approval
    st, kyc_sub = req("POST", "/kyc", {
        "documentType": "PAN Card",
        "documentNo": f"AUD{TS}",
        "panNo": "ABCDE1234F"
    }, token=l2_tok)
    check_eq(checks, "KYC", "User submits KYC documents (starts pending)", st, 201)
    st, _ = req("PUT", f"/admin/kyc/{kyc_sub['id']}/status", {"status": "verified"}, token=adm_tok)
    check_eq(checks, "KYC", "Admin verifies KYC", st, 200)

    # Submit USDT BEP-20 withdrawal #1 -> reject -> verify exact wallet refund!
    w_amt = 25.0
    st, w1 = req("POST", "/withdrawals", {"amount": w_amt, "method": "USDT (BEP-20)", "accountNo": "0x9812A9cB4804B67aFc0e854497eDeF570B16D14c"}, token=l2_tok)
    check_eq(checks, "Withdrawals", "Valid USDT BEP-20 withdrawal locks funds in escrow (pending)", st, 201)
    st, l2_after_w1 = req("GET", "/user/stats", token=l2_tok)
    check_approx(checks, "Withdrawals", "Withdrawal immediately deducts earningsWallet on creation", l2_after_w1["earningsWallet"], l2_earn_before - w_amt)

    st, _ = req("PUT", f"/admin/withdrawals/{w1['id']}/status", {"status": "rejected"}, token=adm_tok)
    check_eq(checks, "Withdrawals", "Admin rejects withdrawal", st, 200)
    st, l2_after_w1_rej = req("GET", "/user/stats", token=l2_tok)
    check_approx(checks, "Withdrawals", "Rejected withdrawal refunds full amount to earningsWallet", l2_after_w1_rej["earningsWallet"], l2_earn_before)

    # Submit USDT TRC-20 withdrawal #2 -> require UTR/TxHash on approve -> approve -> cannot re-approve
    st, w2 = req("POST", "/withdrawals", {"amount": w_amt, "method": "USDT (TRC-20)", "accountNo": "TGoLdFx999Br1nksZ9FineUSDT2026VaultX"}, token=l2_tok)
    check_eq(checks, "Withdrawals", "Second USDT TRC-20 withdrawal created", st, 201)
    st, _ = req("PUT", f"/admin/withdrawals/{w2['id']}/status", {"status": "approved"}, token=adm_tok)
    check_eq(checks, "Withdrawals", "Approving withdrawal without UTR rejected (400)", st, 400)
    st, _ = req("PUT", f"/admin/withdrawals/{w2['id']}/status", {"status": "approved", "utr": f"WUTR-{TS}"}, token=adm_tok)
    check_eq(checks, "Withdrawals", "Approving withdrawal with UTR succeeds", st, 200)
    st, _ = req("PUT", f"/admin/withdrawals/{w2['id']}/status", {"status": "approved", "utr": f"WUTR2-{TS}"}, token=adm_tok)
    check_eq(checks, "Withdrawals", "Double-approving withdrawal rejected (409)", st, 409)

    # ---------------------------------------------------------
    # DOMAIN H: Manual Ledger Adjustment, Bonanza, Summaries, Fraud & Support
    # ---------------------------------------------------------
    st, _ = req("POST", "/admin/ledger/manual-adjust", {
        "userId": l2["id"],
        "type": "DEBIT",
        "amount": 99999,
        "wallet": "deposit",
        "reason": "Over-debit check"
    }, token=adm_tok)
    check_eq(checks, "Admin/Ledger", "Admin manual debit exceeding wallet balance rejected (400)", st, 400)

    st, _ = req("POST", "/admin/ledger/manual-adjust", {
        "userId": l2["id"],
        "type": "CREDIT",
        "amount": 50,
        "wallet": "deposit",
        "reason": "Audit credit"
    }, token=adm_tok)
    check_eq(checks, "Admin/Ledger", "Admin manual deposit credit succeeds", st, 200)

    st, u_sum = req("GET", "/earnings/user-summary", token=l2_tok)
    st, ag_sum = req("GET", "/earnings/agent-summary", token=ag_tok)
    st, adm_sum = req("GET", "/earnings/admin-summary", token=adm_tok)
    check_true(checks, "EarningsHub", "Role earnings summaries load (user, agent, admin)",
               len(str(u_sum)) > 10 and len(str(ag_sum)) > 10 and len(str(adm_sum)) > 10)

    st, bonanzas = req("GET", "/earnings/bonanzas", token=l2_tok)
    if bonanzas:
        st, b_res = req("POST", f"/earnings/bonanzas/{bonanzas[0]['id']}/claim", {}, token=low_tok)
        check_eq(checks, "EarningsHub", "Ineligible user blocked from claiming Bonanza (400)", st, 400)

    st, tk = req("POST", "/support/tickets", {
        "subject": f"Audit Ticket {TS}",
        "message": "Verifying ticket flow"
    }, token=l2_tok)
    check_eq(checks, "Support", "Investor creates support ticket", st, 201)

    total = len(checks)
    failed = [c for c in checks if c[2] == "FAIL"]
    print(f"\n=== AUDIT SUMMARY: {total - len(failed)}/{total} PASSED, {len(failed)} FAILED ===")
    for c in failed:
        print(f"  FAILED: [{c[0]}] {c[1]} -> {c[3]}")
    if failed:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
