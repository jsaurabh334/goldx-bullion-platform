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


def assert_eq(actual, expected, msg):
    if actual != expected:
        raise AssertionError(f"{msg}: expected {expected!r}, got {actual!r}")


def assert_in(actual, expected_set, msg):
    if actual not in expected_set:
        raise AssertionError(f"{msg}: expected one of {expected_set!r}, got {actual!r}")


def assert_true(cond, msg):
    if not cond:
        raise AssertionError(msg)


def approx(a, b, msg):
    if abs(float(a) - float(b)) > 0.01:
        raise AssertionError(f"{msg}: expected ~{b}, got {a}")


def main():
    passed = []

    def ok(name):
        passed.append(name)
        print(f"  PASS: {name}")

    print("=== GoldFX Complete Referral Implicit States Verification ===")

    # Admin & Agent logins
    st, adm = req("POST", "/auth/login", {"email": "admin@goldx.io", "password": "admin123"})
    assert_eq(st, 200, "Admin login")
    adm_tok = adm["token"]

    st, ag = req("POST", "/auth/login", {"email": "agent@goldx.io", "password": "agent123"})
    assert_eq(st, 200, "Agent login")
    ag_tok_demo = ag["token"]
    ag_code_demo = ag["user"].get("agentId") or ag["user"].get("referralCode")
    assert_eq(ag_code_demo, "GX-AG-7701", "Demo agent code")

    # Create isolated test agent via admin so all earnings/settlement deltas start from exact 0.00
    st, new_ag = req("POST", "/admin/agents", {
        "name": f"RefTest Agent {TS}",
        "email": f"reftest_ag_{TS}@example.com",
        "password": "agent123",
        "phone": "+91 90000 00099"
    }, token=adm_tok)
    assert_eq(st, 201, "Admin creates new test agent")
    assert_true(new_ag.get("isActivated") is True, "Admin-created agent is immediately activated")
    assert_true(new_ag.get("agentId", "").startswith("GX-AG-"), "Admin-created agent gets GX-AG-NNNN")
    ok("Admin-created agent initializes activated with unique GX-AG-NNNN code")

    st, ag_login = req("POST", "/auth/login", {"email": f"reftest_ag_{TS}@example.com", "password": "agent123"})
    assert_eq(st, 200, "Test agent login")
    ag = ag_login
    ag_tok = ag_login["token"]
    ag_code = ag_login["user"].get("agentId") or ag_login["user"].get("referralCode")

    st, ag_stats_0 = req("GET", "/user/stats", token=ag_tok)
    assert_eq(st, 200, "Agent initial stats")
    ag_earn_0 = float(ag_stats_0["earningsWallet"])

    # 1. Empty referral signup -> organic user
    st, org = req("POST", "/auth/register", {
        "name": f"RefTest Organic {TS}",
        "email": f"reftest_org_{TS}@example.com",
        "phone": "+91 90000 00001",
        "password": "user123",
        "role": "user",
        "referralCode": ""
    })
    assert_in(st, (200, 201), "Empty referral registration")
    assert_eq(org["user"].get("referredBy", ""), "", "Organic referredBy is empty")
    assert_eq(org["user"].get("assignedAgent", ""), "", "Organic assignedAgent is empty")
    assert_true(org["user"]["referralCode"].startswith("GX-AG-"), "Organic gets GX-AG-XXXX unified partner code")
    ok("Empty referral signup creates organic partner with unique GX-AG code")

    # 2. Invalid referral code rejected
    st, bad = req("POST", "/auth/register", {
        "name": f"RefTest Bad {TS}",
        "email": f"reftest_bad_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": "GX-NOPE-9999"
    })
    assert_eq(st, 400, "Invalid referral code rejected")
    ok("Non-existent referral code rejected with 400")

    # 3. Frozen sponsor rejected
    st, frz_reg = req("POST", "/auth/register", {
        "name": f"RefTest FreezeTarget {TS}",
        "email": f"reftest_frz_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": ag_code
    })
    assert_in(st, (200, 201), "Register user to freeze")
    frz_user = frz_reg["user"]
    st, _ = req("PUT", f"/users/{frz_user['id']}/status", {"status": "frozen"}, token=adm_tok)
    assert_eq(st, 200, "Freeze sponsor account")
    st, frz_child = req("POST", "/auth/register", {
        "name": f"RefTest UnderFrozen {TS}",
        "email": f"reftest_under_frz_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": frz_user["referralCode"]
    })
    assert_eq(st, 400, "Frozen sponsor rejected on registration")
    ok("Frozen/inactive sponsor referral code rejected with 400")

    # 4. Agent referral + campaign tracking (create campaign as demo agent, signup L1 under isolated test agent)
    st, camps = req("GET", "/agent/campaigns", token=ag_tok_demo)
    assert_eq(st, 200, "Fetch agent campaigns")
    assert_true(len(camps) > 0, "At least one seeded campaign exists")
    camp = camps[0]
    camp_signups_before = int(camp.get("signups", 0))

    st, l1_reg = req("POST", "/auth/register", {
        "name": f"RefTest L1 {TS}",
        "email": f"reftest_l1_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": ag_code,
        "campaign": camp["id"]
    })
    assert_eq(st, 200 if st == 200 else 201, "L1 registration under agent + campaign")
    l1 = l1_reg["user"]
    l1_tok = l1_reg["token"]
    assert_eq(l1["referredBy"], ag_code, "L1 referredBy matches agent code")
    assert_eq(l1["assignedAgent"], ag_code, "L1 assignedAgent matches agent code")

    st, camps_after = req("GET", "/agent/campaigns", token=ag_tok_demo)
    camp_after = [c for c in camps_after if c["id"] == camp["id"]][0]
    assert_eq(int(camp_after.get("signups", 0)), camp_signups_before + 1, "Campaign signup counter incremented")
    ok("Agent ?ref= + ?camp= signup links sponsor, agent, and increments campaign signups")

    # 5. User-to-User L2 & L3 chain inheriting root agent
    st, l2_reg = req("POST", "/auth/register", {
        "name": f"RefTest L2 {TS}",
        "email": f"reftest_l2_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": l1["referralCode"]
    })
    assert_in(st, (200, 201), "L2 registration under L1 user")
    l2 = l2_reg["user"]
    l2_tok = l2_reg["token"]
    assert_eq(l2["referredBy"], l1["referralCode"], "L2 referredBy matches L1 referralCode")
    assert_eq(l2["assignedAgent"], ag_code, "L2 inherits assignedAgent from L1 sponsor")

    st, l3_reg = req("POST", "/auth/register", {
        "name": f"RefTest L3 {TS}",
        "email": f"reftest_l3_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": l2["referralCode"]
    })
    assert_in(st, (200, 201), "L3 registration under L2 user")
    l3 = l3_reg["user"]
    l3_tok = l3_reg["token"]
    assert_eq(l3["referredBy"], l2["referralCode"], "L3 referredBy matches L2 referralCode")
    assert_eq(l3["assignedAgent"], ag_code, "L3 inherits assignedAgent across 3 hops")
    ok("User-to-User L2 & L3 referrals inherit root assignedAgent cleanly")

    # 6. Privacy-safe GET /api/user/referrals & scoped GET /api/users (2-role unified partner model)
    assert_eq(l1.get("role"), "agent", "Unified signup promotes user role to 'agent'")
    st, l1_users = req("GET", "/users", token=l1_tok)
    assert_eq(st, 200, "Unified partner calling GET /api/users gets scoped downline")
    l1_user_ids = {u["id"] for u in (l1_users if isinstance(l1_users, list) else [])}
    assert_true(l2["id"] in l1_user_ids and l3["id"] in l1_user_ids, "L1 sees L2 & L3 in scoped /users")
    assert_true(ag["user"]["id"] not in l1_user_ids and org["user"]["id"] not in l1_user_ids, "L1 cannot see upline or sibling users")

    st, l1_refs = req("GET", "/user/referrals", token=l1_tok)
    assert_eq(st, 200, "L1 calling GET /api/user/referrals succeeds")
    ref_map = {r["id"]: r for r in l1_refs}
    assert_true(l2["id"] in ref_map and ref_map[l2["id"]]["level"] == 1, "L2 shows at level 1 under L1")
    assert_true(l3["id"] in ref_map and ref_map[l3["id"]]["level"] == 2, "L3 shows at level 2 under L1")
    assert_true("password" not in ref_map[l2["id"]] and "depositWallet" not in ref_map[l2["id"]], "No password/wallet leaked")

    st, ag_team = req("GET", "/users", token=ag_tok)
    assert_eq(st, 200, "Agent calling GET /api/users succeeds")
    ag_ids = {u["id"] for u in ag_team}
    assert_true({l1["id"], l2["id"], l3["id"]}.issubset(ag_ids), "Agent sees L1, L2, L3 in downline")
    ok("Unified 2-role scoping: /user/referrals returns L1+L2 without wallet leaks & /users is strictly downline-scoped")

    # 7. Activation gate before investment & >=100 USDT zero-fee auto-activation
    st, plans = req("GET", "/plans", token=l1_tok)
    plan_small = next((p for p in plans if float(p.get("minAmount", 0)) < 100), plans[0])
    plan = next((p for p in plans if float(p.get("minAmount", 0)) <= 1000 <= float(p.get("maxAmount", 0))), plans[0])
    min_amt = min(float(plan.get("maxAmount", 500)), max(float(plan.get("minAmount", 100)), 1000.0))

    st, unact_inv = req("POST", "/investments", {"planId": plan_small["id"], "amount": float(plan_small.get("minAmount", 50))}, token=l3_tok)
    assert_eq(st, 400, "Unactivated user blocked from creating investment")
    assert_true(bool(unact_inv.get("needsActivation")), "needsActivation flag returned")
    ok("Unactivated user blocked from investing until >=100 USDT qualifying activation")

    # Top up L1 (150), L2 (150), L3 (1000 + 200) via instant Direct Top-Up -> auto-activates all 3 with 0 extra fee
    st, d1 = req("POST", "/deposits", {"amount": 150, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-L1-{TS}"}, token=l1_tok)
    assert_in(st, (200, 201), f"Deposit L1 failed: {d1}")
    st, d2 = req("POST", "/deposits", {"amount": 150, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-L2-{TS}"}, token=l2_tok)
    assert_in(st, (200, 201), f"Deposit L2 failed: {d2}")
    st, d3 = req("POST", "/deposits", {"amount": min_amt + 200, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-L3-{TS}"}, token=l3_tok)
    assert_in(st, (200, 201), f"Deposit L3 failed: {d3}")

    st, act_l1_dup = req("POST", "/user/activate-id", {}, token=l1_tok)
    assert_eq(st, 400, "Duplicate L1 activation rejected after auto-activation")
    st, ag_stats_1 = req("GET", "/user/stats", token=ag_tok)
    approx(float(ag_stats_1["earningsWallet"]) - ag_earn_0, 0.0, "Zero extra fee deducted/credited on deposit auto-activation")
    ok("Qualifying >=100 USDT deposits auto-activate L1/L2/L3 cleanly without extra fee")

    # 8. Multi-tier commission distribution on L3 investment (1000 USDT):
    #    L2 = 8% (80), L1 = 4% (40), Agent = 2% (20)
    st, inv = req("POST", "/investments", {"planId": plan["id"], "amount": min_amt}, token=l3_tok)
    assert_eq(st, 201, f"Activated L3 investment created (plan={plan}, resp={inv})")

    st, l2_stats_2 = req("GET", "/user/stats", token=l2_tok)
    approx(float(l2_stats_2["earningsWallet"]), min_amt * 0.08, "L2 gets 8% L1 override")
    st, l1_stats_2 = req("GET", "/user/stats", token=l1_tok)
    approx(float(l1_stats_2["earningsWallet"]), min_amt * 0.04, "L1 gets 4% L2 override")
    st, ag_stats_2 = req("GET", "/user/stats", token=ag_tok)
    approx(float(ag_stats_2["earningsWallet"]) - float(ag_stats_1["earningsWallet"]), min_amt * 0.02, "Agent gets 2% L3 override")
    ok("Multi-tier investment commission splits accurately across L1 (8%), L2 (4%), L3 (2%)")

    # 9. Admin settle agent commissions must NOT double-credit already settled commissions
    st, settle_res = req("POST", f"/admin/agents/{ag['user']['id']}/settle", {}, token=adm_tok)
    assert_eq(st, 200, "Admin settle agent commissions returns 200")
    assert_eq(int(settle_res.get("settled", -1)), 0, "Zero pending commissions should settle twice")
    st, ag_stats_3 = req("GET", "/user/stats", token=ag_tok)
    approx(float(ag_stats_3["earningsWallet"]), float(ag_stats_2["earningsWallet"]), "No double settlement of already-settled commissions")
    ok("Settle commissions does not double-credit auto-settled bonuses")

    # 10. Unactivated upline skipped while higher active upline still earns its tier!
    st, u_unact_reg = req("POST", "/auth/register", {
        "name": f"RefTest UnactUpline {TS}",
        "email": f"reftest_unact_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": ag_code
    })
    assert_in(st, (200, 201), "Register unactivated upline under agent")
    u_unact = u_unact_reg["user"]
    u_unact_tok = u_unact_reg["token"]

    st, u_child_reg = req("POST", "/auth/register", {
        "name": f"RefTest ChildOfUnact {TS}",
        "email": f"reftest_child_unact_{TS}@example.com",
        "password": "user123",
        "role": "user",
        "referralCode": u_unact["referralCode"]
    })
    assert_in(st, (200, 201), "Register child under unactivated upline")
    u_child_tok = u_child_reg["token"]
    st, d4 = req("POST", "/deposits", {"amount": min_amt + 200, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-CU-{TS}"}, token=u_child_tok)
    assert_in(st, (200, 201), f"Deposit child failed: {d4}")
    # Child deposit >= 1000 auto-activates cleanly (no separate activate-id call needed)
    st, _ = req("POST", "/user/activate-id", {}, token=u_child_tok)
    assert_eq(st, 400, "Duplicate child activation rejected after auto-activation")
    st, inv2 = req("POST", "/investments", {"planId": plan["id"], "amount": min_amt}, token=u_child_tok)
    assert_eq(st, 201, "Child invests")

    st, u_unact_stats = req("GET", "/user/stats", token=u_unact_tok)
    approx(float(u_unact_stats["earningsWallet"]), 0.0, "Unactivated upline earns 0 commission")
    st, ag_stats_4 = req("GET", "/user/stats", token=ag_tok)
    approx(float(ag_stats_4["earningsWallet"]) - float(ag_stats_3["earningsWallet"]), min_amt * 0.04, "Active Agent still gets L2 4% override above unactivated L1")
    ok("Unactivated upline is skipped for payouts while active L2 Agent still receives 4%")

    # 11. Cyclic referral loop blocked on reassign
    st, cyc1 = req("PUT", f"/users/{l1['id']}/reassign", {"newAgentId": l3["referralCode"]}, token=adm_tok)
    assert_eq(st, 400, "Reassigning L1 under descendant L3 rejected as cyclic loop")
    st, cyc2 = req("PUT", f"/users/{l1['id']}/reassign", {"newAgentId": l1["referralCode"]}, token=adm_tok)
    assert_eq(st, 400, "Self-assigning user as own sponsor rejected")
    ok("Cyclic referral loops (self & descendant reassignment) rejected with 400")

    # 12. Public sponsor lookup & privacy guard
    st, res_ok = req("GET", f"/referrals/resolve?code={ag_code.lower()}")
    assert_eq(st, 200, "Public sponsor resolve returns 200")
    assert_true(res_ok.get("valid") is True, "Case-insensitive sponsor resolves valid")
    assert_eq(res_ok.get("sponsorCode"), ag_code, "Canonical sponsorCode returned")
    assert_true("email" not in res_ok and "password" not in res_ok and "depositWallet" not in res_ok, "Zero PII leaked on public resolve")
    st, res_bad = req("GET", "/referrals/resolve?code=GX-NOPE-9999")
    assert_eq(st, 200, "Invalid sponsor resolve returns 200 with valid=False")
    assert_true(res_bad.get("valid") is False, "Invalid sponsor returns valid=False")
    ok("Public sponsor resolve validates case-insensitively with zero PII leakage")

    # 13. Full campaign attribution funnel: Click -> Signup -> First Funded Conversion -> TotalVolume
    camp_tag = f"cmp{TS}"
    st, camp_created = req("POST", "/agent/campaigns", {"name": f"Sprint Funnel {TS}", "tag": camp_tag}, token=ag_tok)
    assert_in(st, (200, 201), f"Create agent campaign failed: {camp_created}")

    st, clk = req("GET", f"/referrals/resolve?code={ag_code}&camp={camp_tag}")
    assert_eq(st, 200, "Campaign resolve click returns 200")
    assert_true(clk.get("campaignTracked") is True, "Campaign click tracked")

    st, camp_u = req("POST", "/auth/register", {
        "name": f"RefTest CampLead {TS}",
        "email": f"reftest_camp_{TS}@example.com",
        "password": "user123",
        "role": "agent",
        "referralCode": ag_code,
        "campaign": camp_tag,
    })
    assert_in(st, (200, 201), "Campaign-attributed signup succeeds")
    camp_u_tok = camp_u["token"]

    st, dep_c = req("POST", "/deposits", {"amount": min_amt + 200, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-CMP-{TS}"}, token=camp_u_tok)
    assert_in(st, (200, 201), f"Campaign user deposit failed: {dep_c}")
    st, inv_c1 = req("POST", "/investments", {"planId": plan["id"], "amount": min_amt}, token=camp_u_tok)
    assert_eq(st, 201, "Campaign user first investment succeeds")
    # Second investment should increase totalVolume without double-counting Conversions
    amt_small = float(plan_small.get("minAmount", 10))
    if amt_small <= 200:
        st, inv_c2 = req("POST", "/investments", {"planId": plan_small["id"], "amount": amt_small}, token=camp_u_tok)
        assert_eq(st, 201, "Campaign user second investment succeeds")
    else:
        amt_small = 0.0

    st, camp_list = req("GET", "/agent/campaigns", token=ag_tok)
    assert_eq(st, 200, "List agent campaigns succeeds")
    matched_camp = next((c for c in camp_list if c.get("tag") == camp_tag), None)
    assert_true(matched_camp is not None, "Created campaign present in agent campaign list")
    assert_eq(int(matched_camp.get("clicks", 0)), 1, "Campaign clicks == 1")
    assert_eq(int(matched_camp.get("signups", 0)), 1, "Campaign signups == 1")
    assert_eq(int(matched_camp.get("conversions", 0)), 1, "Campaign conversions == 1 (first investment only)")
    approx(float(matched_camp.get("totalVolume", 0)), min_amt + amt_small, "Campaign totalVolume matches sum of investments")
    ok("Campaign funnel attributes clicks -> signups -> first conversions -> totalVolume accurately")

    # 14. Full 5-tier downline reach (L4 = 1%, L5 = 0.5%) + L1..L5 visibility in /user/referrals
    st, l4_reg = req("POST", "/auth/register", {
        "name": f"RefTest L4 {TS}",
        "email": f"reftest_l4_{TS}@example.com",
        "password": "user123",
        "role": "agent",
        "referralCode": l3["referralCode"],
    })
    assert_in(st, (200, 201), "L4 registration succeeds")
    l4 = l4_reg["user"]
    st, _ = req("POST", "/deposits", {"amount": 150, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-L4-{TS}"}, token=l4_reg["token"])

    st, l5_reg = req("POST", "/auth/register", {
        "name": f"RefTest L5 {TS}",
        "email": f"reftest_l5_{TS}@example.com",
        "password": "user123",
        "role": "agent",
        "referralCode": l4["referralCode"],
    })
    assert_in(st, (200, 201), "L5 registration succeeds")
    l5_tok = l5_reg["token"]
    st, _ = req("POST", "/deposits", {"amount": min_amt + 100, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-L5-{TS}"}, token=l5_tok)

    st, ag_before_l5 = req("GET", "/user/stats", token=ag_tok)
    st, l1_before_l5 = req("GET", "/user/stats", token=l1_tok)
    st, inv_l5 = req("POST", "/investments", {"planId": plan["id"], "amount": min_amt}, token=l5_tok)
    assert_eq(st, 201, "L5 investment succeeds")

    st, l1_after_l5 = req("GET", "/user/stats", token=l1_tok)
    st, ag_after_l5 = req("GET", "/user/stats", token=ag_tok)
    approx(float(l1_after_l5["earningsWallet"]) - float(l1_before_l5["earningsWallet"]), min_amt * 0.01, "L1 earns 1% L4 override on L5 investment")
    approx(float(ag_after_l5["earningsWallet"]) - float(ag_before_l5["earningsWallet"]), min_amt * 0.005, "Agent earns 0.5% L5 override on L5 investment")

    st, ag_refs_5 = req("GET", "/user/referrals", token=ag_tok)
    assert_eq(st, 200, "Agent GET /user/referrals succeeds")
    levels_present = {int(r.get("level", 0)) for r in ag_refs_5}
    assert_true({1, 2, 3, 4, 5}.issubset(levels_present), f"All 5 tiers (L1-L5) present in /user/referrals, got {levels_present}")
    ok("Full 5-tier commission payouts (L4=1%, L5=0.5%) and L1-L5 tree visibility verified")

    # 15. Admin Create & Edit Rank -> User achieves rank & reward on hitting target amount
    rnk_name_1 = f"Emerald Star {TS}"
    rnk_name_2 = f"Emerald Pro {TS}"
    st, created_rnk = req("POST", "/admin/earnings/ranks", {
        "name": rnk_name_1,
        "order": 99,
        "rewardPercent": 2.5,
        "fixedReward": 75.0,
        "requiredVolume": 1200.0,
        "requiredDirects": 0,
        "active": True,
    }, token=adm_tok)
    assert_eq(st, 201, f"Admin create rank failed: {created_rnk}")
    rnk_id = created_rnk["id"]

    st, rnk_list = req("GET", "/earnings/ranks", token=ag_tok)
    assert_eq(st, 200, "GET /earnings/ranks returns list")
    assert_true(any(r.get("id") == rnk_id and r.get("name") == rnk_name_1 for r in rnk_list), "New rank visible immediately via /earnings/ranks")

    st, u_rnk_reg = req("POST", "/auth/register", {
        "name": f"RefTest RankTarget {TS}",
        "email": f"reftest_rnk_{TS}@example.com",
        "password": "user123",
        "role": "agent",
    })
    assert_in(st, (200, 201), "Register rank target user")
    u_rnk_tok = u_rnk_reg["token"]
    st, _ = req("POST", "/deposits", {"amount": 1500, "method": "Direct Top-Up (No Gateway)", "instantCredit": True, "referenceUtr": f"DEP-RNK-{TS}"}, token=u_rnk_tok)
    assert_in(st, (200, 201), "Deposit for rank target user")

    st, _ = req("POST", "/investments", {"planId": plan["id"], "amount": min_amt}, token=u_rnk_tok)
    assert_eq(st, 201, "Initial 1000 USDT investment below 1200 target succeeds")
    st, u_rnk_st1 = req("GET", "/user/stats", token=u_rnk_tok)
    assert_true(u_rnk_st1.get("rank") != rnk_name_1, f"User should not hold {rnk_name_1} at 1000 < 1200 target")

    st, _ = req("POST", "/investments", {"planId": plan_small["id"], "amount": 250}, token=u_rnk_tok)
    assert_eq(st, 201, "Second 250 USDT investment crosses 1200 target")
    st, u_rnk_st2 = req("GET", "/user/stats", token=u_rnk_tok)
    assert_eq(u_rnk_st2.get("rank"), rnk_name_1, "User automatically promoted to new rank upon reaching 1200 target")
    approx(float(u_rnk_st2.get("earningsWallet", 0)), 75.0, "User credited 75 USDT fixed rank achievement bonus")

    # Admin edits rank title & verifies automatic re-evaluation updates user rank WITHOUT double-paying 75 USDT
    st, upd_rnk = req("PUT", f"/admin/earnings/ranks/{rnk_id}", {
        "name": rnk_name_2,
        "order": 99,
        "rewardPercent": 3.0,
        "fixedReward": 75.0,
        "requiredVolume": 1200.0,
        "requiredDirects": 0,
        "active": True,
    }, token=adm_tok)
    assert_eq(st, 200, f"Admin update rank failed: {upd_rnk}")
    assert_eq(upd_rnk.get("name"), rnk_name_2, "Edited rank name saved")
    st, u_rnk_st3 = req("GET", "/user/stats", token=u_rnk_tok)
    assert_eq(u_rnk_st3.get("rank"), rnk_name_2, "Edited rank name propagates automatically to qualified user")
    approx(float(u_rnk_st3.get("earningsWallet", 0)), 75.0, "Idempotency check: rank edit does not double-credit bonus")

    # Admin deletes test rank cleanly
    st, _ = req("DELETE", f"/admin/earnings/ranks/{rnk_id}", token=adm_tok)
    assert_eq(st, 200, "Admin delete test rank succeeds")
    ok("Admin create/edit/delete rank + target-amount achievement promotion & one-time bonus verified")

    print(f"\nALL {len(passed)} REFERRAL & RANK CHECKS PASSED!")


if __name__ == "__main__":
    main()
