package main

import (
	"fmt"
	"net/http"
	"sort"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

// applyPagination slices an arbitrary typed slice when ?limit or ?offset is requested,
// returning the sliced items alongside the full pre-pagination count.
func applyPagination[T any](items []T, limitStr, offsetStr string) ([]T, int) {
	total := len(items)
	if limitStr == "" && offsetStr == "" {
		return items, total
	}
	offset, _ := strconv.Atoi(offsetStr)
	limit, _ := strconv.Atoi(limitStr)
	if offset < 0 {
		offset = 0
	}
	if offset >= total {
		return []T{}, total
	}
	end := total
	if limit > 0 && offset+limit < end {
		end = offset + limit
	}
	return items[offset:end], total
}

func respondPaginated[T any](c *gin.Context, items []T) {
	sliced, total := applyPagination(items, c.Query("limit"), c.Query("offset"))
	c.Header("X-Total-Count", strconv.Itoa(total))
	RespondWithETag(c, sliced)
}

func buildUserEarningsSummaryPayload(user User) gin.H {
	userRecords := make([]UserEarningRecord, 0)
	var passive, directRef, lvlInc, rankRew, bonanza float64

	for _, rec := range db.EarningRecords {
		if rec.UserID == user.ID {
			userRecords = append(userRecords, rec)
			switch rec.Category {
			case "PASSIVE", "FD_INTEREST":
				passive += rec.Amount
			case "DIRECT_REFERRAL":
				directRef += rec.Amount
			case "LEVEL_INCOME":
				lvlInc += rec.Amount
			case "RANK_REWARD":
				rankRew += rec.Amount
			case "BONANZA":
				bonanza += rec.Amount
			}
		}
	}
	for _, comm := range db.Commissions {
		if comm.AgentID == user.ReferralCode || comm.AgentID == user.AgentID || comm.AgentID == user.ID {
			directRef += comm.EarnedAmount
		}
	}

	return gin.H{
		"user": gin.H{
			"id":             user.ID,
			"name":           user.Name,
			"isActivated":    user.IsActivated,
			"activatedAt":    user.ActivatedAt,
			"currentLevel":   user.CurrentLevel,
			"rank":           user.Rank,
			"depositWallet":  user.DepositWallet,
			"earningsWallet": user.EarningsWallet,
			"fdWallet":       user.FDWallet,
			"totalInvested":  user.TotalInvested,
			"totalEarned":    user.TotalEarned,
			"withdrawable":   user.EarningsWallet + user.FDWallet,
		},
		"categories": gin.H{
			"passive": gin.H{
				"earned":      passive,
				"monthlyRate": db.EarningsConfig.PassiveMonthlyRate,
				"status":      db.EarningsConfig.PassiveEnabled,
				"compliance":  db.EarningsConfig.PassiveComplianceApproved,
			},
			"directReferral": gin.H{
				"earned": directRef,
				"rate":   func() float64 { if len(db.CommissionRates) > 0 { return db.CommissionRates[0] }; return db.EarningsConfig.DirectReferralPercent }(),
				"status": db.EarningsConfig.DirectReferralEnabled,
			},
			"levelIncome": gin.H{
				"earned":       lvlInc,
				"currentLevel": user.CurrentLevel,
				"upgradeFee":   db.EarningsConfig.LevelUpgradeFee,
			},
			"rankRewards": gin.H{
				"earned":        rankRew,
				"currentRank":   user.Rank,
				"rewardPercent": db.EarningsConfig.RankRewardPercent,
			},
			"bonanzaOffers": gin.H{
				"earned":       bonanza,
				"activeOffers": len(db.Bonanzas),
			},
		},
		"records": userRecords,
		"levels":  db.Levels,
		"ranks":   db.Ranks,
	}
}

func buildAgentEarningsSummaryPayload(agentID string) gin.H {
	type DownlineMember struct {
		ID            string  `json:"id"`
		Name          string  `json:"name"`
		Email         string  `json:"email"`
		Phone         string  `json:"phone"`
		IsActivated   bool    `json:"isActivated"`
		ActivatedAt   string  `json:"activatedAt"`
		CurrentLevel  int     `json:"currentLevel"`
		TotalInvested float64 `json:"totalInvested"`
		DepositWallet float64 `json:"depositWallet"`
		Status        string  `json:"status"`
		CreatedAt     string  `json:"createdAt"`
		CommFromUser  float64 `json:"commFromUser"`
	}

	downline := make([]DownlineMember, 0)
	var totalVolume, totalAgentComm float64
	var activeMembers int

	for _, u := range db.Users {
		if u.Role != "admin" && (u.ReferredBy == agentID || u.AssignedAgent == agentID) {
			var commSum float64
			for _, comm := range db.Commissions {
				if comm.FromUserID == u.ID && comm.AgentID == agentID {
					commSum += comm.EarnedAmount
				}
			}
			if u.IsActivated {
				activeMembers++
			}
			totalVolume += u.TotalInvested
			totalAgentComm += commSum
			downline = append(downline, DownlineMember{
				ID:            u.ID,
				Name:          u.Name,
				Email:         u.Email,
				Phone:         u.Phone,
				IsActivated:   u.IsActivated,
				ActivatedAt:   u.ActivatedAt,
				CurrentLevel:  u.CurrentLevel,
				TotalInvested: u.TotalInvested,
				DepositWallet: u.DepositWallet,
				Status:        u.Status,
				CreatedAt:     u.CreatedAt,
				CommFromUser:  commSum,
			})
		}
	}

	sort.Slice(downline, func(i, j int) bool { return downline[i].ID < downline[j].ID })

	return gin.H{
		"agentId":         agentID,
		"downline":        downline,
		"totalMembers":    len(downline),
		"activeMembers":   activeMembers,
		"totalTeamVolume": totalVolume,
		"totalCommission": totalAgentComm,
	}
}

func buildAdminEarningsSummaryPayload() gin.H {
	var totalPassive, totalDirect, totalLevel, totalRank, totalBonanza float64
	for _, rec := range db.EarningRecords {
		switch rec.Category {
		case "PASSIVE", "FD_INTEREST":
			totalPassive += rec.Amount
		case "DIRECT_REFERRAL":
			totalDirect += rec.Amount
		case "LEVEL_INCOME":
			totalLevel += rec.Amount
		case "RANK_REWARD":
			totalRank += rec.Amount
		case "BONANZA":
			totalBonanza += rec.Amount
		}
	}
	var totalActivationFees, totalUpgradeFees float64
	for _, entry := range db.Ledger {
		if entry.Type == "ACTIVATION_FEE" {
			totalActivationFees += entry.Debit
		} else if entry.Type == "LEVEL_UPGRADE_FEE" {
			totalUpgradeFees += entry.Debit
		}
	}

	return gin.H{
		"config": db.EarningsConfig,
		"metrics": gin.H{
			"totalPassiveDisbursed":  totalPassive,
			"totalDirectReferral":    totalDirect,
			"totalLevelRewards":      totalLevel,
			"totalRankRewards":       totalRank,
			"totalBonanzaPaid":       totalBonanza,
			"totalActivationFees":    totalActivationFees,
			"totalUpgradeFees":       totalUpgradeFees,
			"totalEarningsDisbursed": totalPassive + totalDirect + totalLevel + totalRank + totalBonanza,
		},
		"levels":   db.Levels,
		"ranks":    db.Ranks,
		"bonanzas": db.Bonanzas,
		"records":  db.EarningRecords,
	}
}

// handleBootstrap consolidates the authenticated caller's initial hydration payload
// into a single role-scoped response with ETag (304 Not Modified) support.
func handleBootstrap(c *gin.Context) {
	userID := currentUserID(c)
	db.mu.Lock()
	accrueDueFDInterestLocked(time.Now(), userID, false)
	db.mu.Unlock()

	db.mu.RLock()
	defer db.mu.RUnlock()

	role := c.GetString("role")
	actor, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	graph := buildDownlineGraph()
	var actorDownline map[string]int
	if role != "admin" {
		actorDownline = collectDownlineFromGraph(graph, actor, MaxDownlineLevels)
	}
	reconcileAgentMetricsWithGraph(&actor, graph)
	if actor.Devices == nil {
		actor.Devices = []Device{
			{ID: fmt.Sprintf("dev_%s_1", actor.ID), Name: "Chrome Web Browser (Current Session)", IP: "103.84.212.14", Location: "Mumbai, India", LastLogin: actor.CreatedAt, IsCurrent: true},
			{ID: fmt.Sprintf("dev_%s_2", actor.ID), Name: "GoldFX Companion iOS / Mobile", IP: "49.36.118.92", Location: "Delhi NCR, India", LastLogin: "2026-12-01 09:40", IsCurrent: false},
		}
	}
	actor.Password = ""

	plans := make([]InvestmentPlan, 0, len(db.Plans))
	for _, p := range db.Plans {
		plans = append(plans, p)
	}
	sort.Slice(plans, func(i, j int) bool { return plans[i].ID < plans[j].ID })

	var deposits []Deposit
	var withdrawals []Withdrawal
	var kyc []KYCRequest
	var ledger []LedgerEntry
	var investments []Investment
	var commissions []Commission
	var bankAccounts []BankAccount
	var tickets []SupportTicket

	if role == "admin" {
		deposits = db.Deposits
		withdrawals = db.Withdrawals
		kyc = db.KYCRequests
		ledger = db.Ledger
		investments = db.Investments
		commissions = db.Commissions
		bankAccounts = db.BankAccounts
		tickets = db.Tickets
	} else {
		deposits = make([]Deposit, 0)
		for _, d := range db.Deposits {
			if d.UserID == userID {
				deposits = append(deposits, d)
			}
		}
		withdrawals = make([]Withdrawal, 0)
		for _, w := range db.Withdrawals {
			if w.UserID == userID {
				withdrawals = append(withdrawals, w)
			}
		}
		kyc = make([]KYCRequest, 0)
		for _, k := range db.KYCRequests {
			if k.UserID == userID {
				kyc = append(kyc, k)
			}
		}
		ledger = make([]LedgerEntry, 0)
		for _, l := range db.Ledger {
			if l.UserID == userID {
				ledger = append(ledger, l)
			}
		}
		for _, inv := range db.Investments {
			if inv.UserID == userID || actorDownline[inv.UserID] > 0 {
				investments = append(investments, inv)
			}
		}
		commissions = make([]Commission, 0)
		for _, comm := range db.Commissions {
			if comm.AgentID == actor.AgentID || comm.AgentID == actor.ReferralCode || comm.FromUserID == userID {
				commissions = append(commissions, comm)
			}
		}
		bankAccounts = make([]BankAccount, 0)
		for _, ba := range db.BankAccounts {
			if ba.UserID == userID {
				bankAccounts = append(bankAccounts, ba)
			}
		}
		tickets = make([]SupportTicket, 0)
		for _, t := range db.Tickets {
			if t.UserID == userID {
				tickets = append(tickets, t)
			}
		}
	}

	resp := gin.H{
		"user":             actor,
		"plans":            plans,
		"deposits":         deposits,
		"withdrawals":      withdrawals,
		"kyc":              kyc,
		"gateway":          db.Gateway,
		"ledger":           ledger,
		"cms":              db.CMS,
		"investments":      investments,
		"commissions":      commissions,
		"bankAccounts":     bankAccounts,
		"earningsConfig":   db.EarningsConfig,
		"earningsLevels":   db.Levels,
		"earningsRanks":    db.Ranks,
		"earningsBonanzas": db.Bonanzas,
		"commissionRates":  append([]float64(nil), db.CommissionRates...),
		"supportTickets":   tickets,
	}

	if role == "admin" {
		resp["fraudAlerts"] = db.FraudAlerts
		resp["systemHealth"] = db.Health
		resp["adminEarningsSummary"] = buildAdminEarningsSummaryPayload()
	}

	if role == "admin" || role == "agent" {
		users := make([]User, 0)
		agents := make([]User, 0)
		for _, u := range db.Users {
			if u.Role == "admin" {
				continue
			}
			if role == "admin" {
				reconcileAgentMetricsWithGraph(&u, graph)
				u.Password = ""
				users = append(users, u)
				agents = append(agents, u)
			} else if u.ID == userID {
				reconcileAgentMetricsWithGraph(&u, graph)
				u.Password = ""
				agents = append(agents, u)
			} else if actorDownline[u.ID] > 0 {
				u.Password = ""
				users = append(users, u)
			}
		}
		var campaigns []AgentCampaign
		if role == "admin" {
			campaigns = db.Campaigns
		} else {
			campaigns = make([]AgentCampaign, 0)
			for _, camp := range db.Campaigns {
				if camp.AgentID == actor.AgentID || camp.AgentID == actor.ReferralCode {
					campaigns = append(campaigns, camp)
				}
			}
		}
		sort.Slice(users, func(i, j int) bool { return users[i].ID < users[j].ID })
		sort.Slice(agents, func(i, j int) bool { return agents[i].ID < agents[j].ID })
		agID := actor.AgentID
		if agID == "" {
			agID = actor.ReferralCode
		}
		resp["users"] = users
		resp["agents"] = agents
		resp["campaigns"] = campaigns
		resp["agentEarningsSummary"] = buildAgentEarningsSummaryPayload(agID)
	}

	if role != "admin" {
		type ReferralMemberView struct {
			ID            string  `json:"id"`
			Name          string  `json:"name"`
			ReferralCode  string  `json:"referralCode"`
			ReferredBy    string  `json:"referredBy"`
			TotalInvested float64 `json:"totalInvested"`
			Status        string  `json:"status"`
			KYCStatus     string  `json:"kycStatus"`
			IsActivated   bool    `json:"isActivated"`
			CreatedAt     string  `json:"createdAt"`
			Level         int     `json:"level"`
		}
		downline := actorDownline
		if downline == nil {
			downline = collectDownlineFromGraph(graph, actor, MaxDownlineLevels)
		}
		refs := make([]ReferralMemberView, 0, len(downline))
		for uid, lvl := range downline {
			if mem, ok := db.Users[uid]; ok {
				refs = append(refs, ReferralMemberView{
					ID:            mem.ID,
					Name:          mem.Name,
					ReferralCode:  mem.ReferralCode,
					ReferredBy:    mem.ReferredBy,
					TotalInvested: mem.TotalInvested,
					Status:        mem.Status,
					KYCStatus:     mem.KYCStatus,
					IsActivated:   mem.IsActivated,
					CreatedAt:     mem.CreatedAt,
					Level:         lvl,
				})
			}
		}
		sort.Slice(refs, func(i, j int) bool { return refs[i].ID < refs[j].ID })
		resp["userReferrals"] = refs
		resp["userEarningsSummary"] = buildUserEarningsSummaryPayload(actor)
	}

	RespondWithETag(c, resp)
}
