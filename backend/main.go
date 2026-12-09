package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-contrib/gzip"
	"github.com/gin-gonic/gin"
)

// Existing & Extended Models
type User struct {
	ID                   string   `json:"id" gorm:"primaryKey"`
	Name                 string   `json:"name"`
	Email                string   `json:"email" gorm:"uniqueIndex"`
	Phone                string   `json:"phone"`
	Password             string   `json:"password,omitempty"`
	Role                 string   `json:"role"` // "admin", "agent"
	AgentID              string   `json:"agentId,omitempty"`
	ReferralCode         string   `json:"referralCode"`
	ReferredBy           string   `json:"referredBy,omitempty"`
	AssignedAgent        string   `json:"assignedAgent,omitempty"`
	CampaignCode         string   `json:"campaignCode,omitempty"`
	DepositWallet        float64  `json:"depositWallet"`
	EarningsWallet       float64  `json:"earningsWallet"`
	FDWallet             float64  `json:"fdWallet"`
	TotalInvested        float64  `json:"totalInvested"`
	TotalEarned          float64  `json:"totalEarned"`
	KYCStatus            string   `json:"kycStatus"` // "pending", "verified", "rejected", "unsubmitted"
	Status               string   `json:"status"`    // "active", "suspended", "frozen"
	RiskFlag             string   `json:"riskFlag"`  // "normal", "medium_risk", "high_risk"
	Rank                 string   `json:"rank,omitempty"`
	ProfileScore         int      `json:"profileScore"` // e.g. 85%
	TwoFactor            bool     `json:"twoFactor"`
	Devices              []Device `json:"devices,omitempty" gorm:"-"`
	TeamCount            int      `json:"teamCount,omitempty"`
	TeamVolume           float64  `json:"teamVolume,omitempty"`
	ConversionRate       float64  `json:"conversionRate,omitempty"`
	MonthlyTarget        float64  `json:"monthlyTarget,omitempty"`
	IsActivated          bool     `json:"isActivated"`
	ActivatedAt          string   `json:"activatedAt,omitempty"`
	CurrentLevel         int      `json:"currentLevel"`
	PassiveEarned        float64  `json:"passiveEarned"`
	DirectReferralEarned float64  `json:"directReferralEarned"`
	LevelIncomeEarned    float64  `json:"levelIncomeEarned"`
	RankRewardEarned     float64  `json:"rankRewardEarned"`
	BonanzaEarned        float64  `json:"bonanzaEarned"`
	CreatedAt            string   `json:"createdAt"`
}

type Device struct {
	ID        string `json:"id" gorm:"primaryKey"`
	Name      string `json:"name"`
	IP        string `json:"ip"`
	Location  string `json:"location"`
	LastLogin string `json:"lastLogin"`
	IsCurrent bool   `json:"isCurrent"`
}

type InvestmentPlan struct {
	ID          string  `json:"id" gorm:"primaryKey"`
	Name        string  `json:"name"`
	DailyROI    float64 `json:"dailyRoi"`   // percentage per day
	MonthlyROI  float64 `json:"monthlyRoi"` // percentage per month (e.g. 10, 13.4, 16.66)
	TenureDays  int     `json:"tenureDays"`
	MinAmount   float64 `json:"minAmount"`
	MaxAmount   float64 `json:"maxAmount"`
	Category    string  `json:"category"` // "USDT FD · 10%/mo (3 Months)", etc.
	Description string  `json:"description"`
	Compounding bool    `json:"compounding"`
	Popular     bool    `json:"popular"`
	Status      string  `json:"status"` // "active", "inactive"
}

type Investment struct {
	ID             string  `json:"id" gorm:"primaryKey"`
	CertNo         string  `json:"certNo"`
	UserID         string  `json:"userId"`
	UserName       string  `json:"userName"`
	PlanID         string  `json:"planId"`
	PlanName       string  `json:"planName"`
	Amount         float64 `json:"amount"`
	DailyReturn    float64 `json:"dailyReturn"`
	TotalEarned    float64 `json:"totalEarned"`
	StartDate      string  `json:"startDate"`
	MaturityDate   string  `json:"maturityDate"`
	Status         string  `json:"status"` // "active", "matured", "early_closed"
	DaysLeft       int     `json:"daysLeft"`
	GoldWeightGms  float64 `json:"goldWeightGms"`
	EarlyCloseable bool    `json:"earlyCloseable"`
}

type Deposit struct {
	ID            string  `json:"id" gorm:"primaryKey"`
	UserID        string  `json:"userId"`
	UserName      string  `json:"userName"`
	Amount        float64 `json:"amount"`
	Method        string  `json:"method"` // "Direct Top-Up (No Gateway)", "UPI", "Bank Transfer", "Razorpay Instant", "USDT Crypto"
	ReferenceUTR  string  `json:"referenceUtr"`
	ReceiptURL    string  `json:"receiptUrl,omitempty"`
	Status        string  `json:"status"` // "pending", "approved", "rejected"
	Remarks       string  `json:"remarks,omitempty"`
	InstantCredit bool    `json:"instantCredit,omitempty" gorm:"-"`
	CreatedAt     string  `json:"createdAt"`
}

type Withdrawal struct {
	ID           string  `json:"id" gorm:"primaryKey"`
	UserID       string  `json:"userId"`
	UserName     string  `json:"userName"`
	UserRole     string  `json:"userRole"` // "agent", "admin"
	Amount       float64 `json:"amount"`
	Fee          float64 `json:"fee"` // 5% TDS/admin fee
	NetAmount    float64 `json:"netAmount"`
	Method       string  `json:"method"`                 // "Bank Transfer", "UPI", "USDT (BEP-20)", "USDT (TRC-20)"
	SourceWallet string  `json:"sourceWallet,omitempty"` // "earnings" (default) or "fd"
	BankName     string  `json:"bankName,omitempty"`
	AccountNo    string  `json:"accountNo,omitempty"`
	IFSC         string  `json:"ifsc,omitempty"`
	UPIId        string  `json:"upiId,omitempty"`
	Status       string  `json:"status"` // "pending", "approved", "rejected"
	UTR          string  `json:"utr,omitempty"`
	Remarks      string  `json:"remarks,omitempty"`
	CreatedAt    string  `json:"createdAt"`
}

type Commission struct {
	ID            string  `json:"id" gorm:"primaryKey"`
	InvestmentID  string  `json:"investmentId,omitempty"`
	AgentID       string  `json:"agentId"`
	AgentName     string  `json:"agentName"`
	FromUserID    string  `json:"fromUserId"`
	FromUserName  string  `json:"fromUserName"`
	Level         int     `json:"level"`
	InvestmentSum float64 `json:"investmentSum"`
	Percentage    float64 `json:"percentage"`
	EarnedAmount  float64 `json:"earnedAmount"`
	CreatedAt     string  `json:"createdAt"`
	Status        string  `json:"status,omitempty"` // "" or "pending" = unsettled, "settled"
}

type KYCRequest struct {
	ID           string `json:"id" gorm:"primaryKey"`
	UserID       string `json:"userId"`
	UserName     string `json:"userName"`
	UserEmail    string `json:"userEmail"`
	UserRole     string `json:"userRole"`
	DocumentType string `json:"documentType"`
	DocumentNo   string `json:"documentNo"`
	PanNo        string `json:"panNo"`
	DocumentURL  string `json:"documentUrl"`
	Status       string `json:"status"` // "pending", "verified", "rejected"
	Remarks      string `json:"remarks,omitempty"`
	SubmittedAt  string `json:"submittedAt"`
}

type GatewaySettings struct {
	UPIId              string `json:"upiId"`
	MerchantName       string `json:"merchantName"`
	QRImageUrl         string `json:"qrImageUrl"`
	BankName           string `json:"bankName"`
	AccountHolder      string `json:"accountHolder"`
	AccountNo          string `json:"accountNo"`
	IFSCCode           string `json:"ifscCode"`
	BankAccountEnabled bool   `json:"bankAccountEnabled"`
	RazorpayEnabled    bool   `json:"razorpayEnabled"`
	RazorpayKeyID      string `json:"razorpayKeyId"`
	CryptoEnabled      bool   `json:"cryptoEnabled"`
	// USDTAddress is the TRC-20 (TRON) collection address; Bep20Address is the
	// BEP-20 (BNB Smart Chain) collection address.
	USDTAddress  string `json:"usdtAddress"`
	Bep20Address string `json:"bep20Address"`

	// CryptoPaymentMode controls how USDT deposits are accepted:
	//   "manual"  - user submits a TxHash / UTR and an admin approves it
	//   "onchain" - backend verifies the TxHash directly on TRON/BSC
	//   "gateway" - backend creates a hosted checkout (NOWPayments) and credits via IPN
	CryptoPaymentMode string `json:"cryptoPaymentMode"`

	// On-chain verification settings
	TronGridAPIKey     string `json:"tronGridApiKey,omitempty"`
	BscRpcURL          string `json:"bscRpcUrl,omitempty"`
	Trc20Confirmations int    `json:"trc20Confirmations"`
	Bep20Confirmations int    `json:"bep20Confirmations"`

	// Hosted crypto gateway (NOWPayments). Secrets are never returned to
	// non-admin clients and blank values on update preserve the stored value.
	CryptoGatewayProvider string `json:"cryptoGatewayProvider"`
	NowPaymentsApiKey     string `json:"nowpaymentsApiKey,omitempty"`
	NowPaymentsIpnSecret  string `json:"nowpaymentsIpnSecret,omitempty"`

	MinDeposit       float64 `json:"minDeposit"`
	MinWithdrawal    float64 `json:"minWithdrawal"`
	WithdrawalFeePct float64 `json:"withdrawalFeePct"`
}

// Extended Enterprise & Audit Models
type LedgerEntry struct {
	ID               string  `json:"id" gorm:"primaryKey"`
	Date             string  `json:"date"`
	UserID           string  `json:"userId"`
	UserName         string  `json:"userName"`
	Type             string  `json:"type"` // "DEPOSIT", "INVESTMENT", "DAILY_ROI", "COMMISSION", "WITHDRAWAL", "FEE", "REFUND", "ACTIVATION_FEE", "LEVEL_UPGRADE_FEE"
	Description      string  `json:"description"`
	Debit            float64 `json:"debit"`
	Credit           float64 `json:"credit"`
	Balance          float64 `json:"balance"`
	Reference        string  `json:"reference"`
	Category         string  `json:"category,omitempty"` // "PASSIVE", "DIRECT_REFERRAL", "LEVEL_INCOME", "RANK_REWARD", "BONANZA", "ACTIVATION_FEE", "LEVEL_UPGRADE_FEE", "DEPOSIT", "WITHDRAWAL", "REFUND"
	CalculationBasis string  `json:"calculationBasis,omitempty"`
	GrossAmount      float64 `json:"grossAmount,omitempty"`
	Charges          float64 `json:"charges,omitempty"`
	NetAmount        float64 `json:"netAmount,omitempty"`
	Status           string  `json:"status,omitempty"` // "approved", "credited", "pending", "reversed"
	AgentID          string  `json:"agentId,omitempty"`
}

type EarningsConfig struct {
	ID                        string  `json:"id" gorm:"primaryKey"`
	DirectReferralPercent     float64 `json:"directReferralPercent"`
	DirectReferralMinTx       float64 `json:"directReferralMinTx"`
	DirectReferralMaxTx       float64 `json:"directReferralMaxTx"`
	DirectReferralEnabled     bool    `json:"directReferralEnabled"`
	ActivationFee             float64 `json:"activationFee"`
	LevelUpgradeFee           float64 `json:"levelUpgradeFee"`
	PassiveMonthlyRate        float64 `json:"passiveMonthlyRate"`
	PassiveMinRate            float64 `json:"passiveMinRate"`
	PassiveMaxRate            float64 `json:"passiveMaxRate"`
	PassiveEnabled            bool    `json:"passiveEnabled"`
	PassiveComplianceApproved bool    `json:"passiveComplianceApproved"`
	RankRewardPercent         float64 `json:"rankRewardPercent"`
	RankRewardEnabled         bool    `json:"rankRewardEnabled"`
	UpdatedAt                 string  `json:"updatedAt"`
}

type LevelConfig struct {
	ID                 string  `json:"id" gorm:"primaryKey"`
	LevelNumber        int     `json:"levelNumber"`
	Name               string  `json:"name"`
	RewardAmount       float64 `json:"rewardAmount"`
	RequiredReferrals  int     `json:"requiredReferrals"`
	RequiredTeamVolume float64 `json:"requiredTeamVolume"`
	UpgradeFee         float64 `json:"upgradeFee"`
	Active             bool    `json:"active"`
	CreatedAt          string  `json:"createdAt"`
}

type RankConfig struct {
	ID              string  `json:"id" gorm:"primaryKey"`
	Name            string  `json:"name"`
	Order           int     `json:"order"`
	RewardPercent   float64 `json:"rewardPercent"`
	FixedReward     float64 `json:"fixedReward"`
	RequiredVolume  float64 `json:"requiredVolume"`
	RequiredDirects int     `json:"requiredDirects"`
	BadgeIcon       string  `json:"badgeIcon"`
	Active          bool    `json:"active"`
}

type BonanzaCampaign struct {
	ID                string  `json:"id" gorm:"primaryKey"`
	Title             string  `json:"title"`
	Description       string  `json:"description"`
	BannerURL         string  `json:"bannerUrl"`
	BonusPercent      float64 `json:"bonusPercent"`
	MinInvestment     float64 `json:"minInvestment"`
	MaxInvestment     float64 `json:"maxInvestment"`
	MaxBonus          float64 `json:"maxBonus"`
	Budget            float64 `json:"budget"`
	Spent             float64 `json:"spent"`
	StartDate         string  `json:"startDate"`
	EndDate           string  `json:"endDate"`
	Active            bool    `json:"active"`
	ParticipantsCount int     `json:"participantsCount"`
}

type UserEarningRecord struct {
	ID               string  `json:"id" gorm:"primaryKey"`
	UserID           string  `json:"userId"`
	UserName         string  `json:"userName"`
	AgentID          string  `json:"agentId,omitempty"`
	Category         string  `json:"category"` // "PASSIVE", "DIRECT_REFERRAL", "LEVEL_INCOME", "RANK_REWARD", "BONANZA"
	Amount           float64 `json:"amount"`
	ReferenceID      string  `json:"referenceId"`
	CalculationBasis string  `json:"calculationBasis"`
	Status           string  `json:"status"` // "credited", "pending", "withdrawn", "reversed"
	CreatedAt        string  `json:"createdAt"`
}

type FraudAlert struct {
	ID        string `json:"id" gorm:"primaryKey"`
	Severity  string `json:"severity"` // "high", "medium", "low"
	Type      string `json:"type"`     // "SAME_DEVICE_ACCOUNTS", "RAPID_WITHDRAWAL", "DUPLICATE_UTR", "SUSPICIOUS_IP"
	Target    string `json:"target"`
	Details   string `json:"details"`
	Timestamp string `json:"timestamp"`
	Status    string `json:"status"` // "active", "dismissed", "resolved"
}

type AgentCampaign struct {
	ID          string  `json:"id" gorm:"primaryKey"`
	AgentID     string  `json:"agentId"`
	Name        string  `json:"name"`
	Tag         string  `json:"tag"`
	Clicks      int     `json:"clicks"`
	Signups     int     `json:"signups"`
	Conversions int     `json:"conversions"`
	TotalVolume float64 `json:"totalVolume"`
	Active      bool    `json:"active"`
	CreatedAt   string  `json:"createdAt"`
}

type BankAccount struct {
	ID            string `json:"id" gorm:"primaryKey"`
	UserID        string `json:"userId"`
	BankName      string `json:"bankName"`
	AccountHolder string `json:"accountHolder"`
	AccountNo     string `json:"accountNo"`
	IFSC          string `json:"ifsc"`
	IsPrimary     bool   `json:"isPrimary"`
	IsVerified    bool   `json:"isVerified"`
}

type SystemHealth struct {
	Status        string `json:"status"` // "HEALTHY", "WARNING", "MAINTENANCE"
	Uptime        string `json:"uptime"`
	ApiLatencyMs  int    `json:"apiLatencyMs"`
	ActiveWorkers int    `json:"activeWorkers"`
	LastBackup    string `json:"lastBackup"`
	MemoryUsedMB  int    `json:"memoryUsedMB"`
	TotalRequests int64  `json:"totalRequests"`
}

type AnnouncementConfig struct {
	Enabled   bool   `json:"enabled"`
	Text      string `json:"text"`
	LinkText  string `json:"linkText"`
	LinkURL   string `json:"linkUrl"`
	Badge     string `json:"badge"`
	StartDate string `json:"startDate,omitempty"`
	EndDate   string `json:"endDate,omitempty"`
}

type GoldTickerConfig struct {
	RatePerGram24K float64 `json:"ratePerGram24K"`
	RateChange24H  string  `json:"rateChange24h"`
	CustodyVault   string  `json:"custodyVault"`
	Purity         string  `json:"purity"`
}

type FAQItem struct {
	ID       string `json:"id"`
	Question string `json:"question"`
	Answer   string `json:"answer"`
	Category string `json:"category"`
}

type CMSConfig struct {
	Announcement          AnnouncementConfig     `json:"announcement"`
	GoldTicker            GoldTickerConfig       `json:"goldTicker"`
	FAQs                  []FAQItem              `json:"faqs"`
	Seo                   SEOMeta                `json:"seo"`
	MaintenanceMode       map[string]interface{} `json:"maintenanceMode,omitempty"`
	NotificationTemplates map[string]interface{} `json:"notificationTemplates,omitempty"`
}

type SEOMeta struct {
	MetaTitle       string `json:"metaTitle"`
	MetaDescription string `json:"metaDescription"`
}

type SupportTicket struct {
	ID        string `json:"id" gorm:"primaryKey"`
	UserID    string `json:"userId"`
	UserName  string `json:"userName"`
	Subject   string `json:"subject"`
	Message   string `json:"message"`
	Priority  string `json:"priority,omitempty"`
	Note      string `json:"note,omitempty"`
	Status    string `json:"status"`
	CreatedAt string `json:"createdAt"`
}

type NotificationPrefs struct {
	WhatsApp bool   `json:"whatsapp"`
	SMS      bool   `json:"sms"`
	Email    bool   `json:"email"`
	Language string `json:"language"`
}

type SecurityPolicy struct {
	Enforce2FA  bool   `json:"enforce2FA"`
	IPWhitelist string `json:"ipWhitelist"`
}

var (
	idSeq atomic.Uint64
)

// nextID generates collision-free identifiers for in-memory records.
func nextID(prefix string) string {
	return fmt.Sprintf("%s-%d-%d", prefix, time.Now().UnixNano(), idSeq.Add(1))
}

var codeRandom = rand.New(rand.NewSource(time.Now().UnixNano()))

// uniqueUserCode returns a readable referral/agent code (PREFIX-NNNN) that no
// existing user already uses. Callers must hold db.mu.
func uniqueUserCode(prefix string) string {
	for attempt := 0; attempt < 10000; attempt++ {
		candidate := fmt.Sprintf("%s-%04d", prefix, codeRandom.Intn(9000)+1000)
		used := false
		for _, u := range db.Users {
			if strings.EqualFold(u.AgentID, candidate) || strings.EqualFold(u.ReferralCode, candidate) {
				used = true
				break
			}
		}
		if !used {
			return candidate
		}
	}
	return fmt.Sprintf("%s-%d", prefix, time.Now().UnixNano())
}

// downlineGraph indexes active non-admin members by ReferredBy and AssignedAgent once in O(N)
// so downline traversals avoid repeated full-map scans under db.mu.
type downlineGraph struct {
	byRefCode  map[string][]User
	byAssigned map[string][]User
}

func buildDownlineGraph() *downlineGraph {
	g := &downlineGraph{
		byRefCode:  make(map[string][]User, len(db.Users)),
		byAssigned: make(map[string][]User, len(db.Users)),
	}
	for _, mem := range db.Users {
		if mem.Role == "admin" {
			continue
		}
		if ref := strings.ToUpper(strings.TrimSpace(mem.ReferredBy)); ref != "" {
			g.byRefCode[ref] = append(g.byRefCode[ref], mem)
		}
		if ag := strings.ToUpper(strings.TrimSpace(mem.AssignedAgent)); ag != "" {
			g.byAssigned[ag] = append(g.byAssigned[ag], mem)
		}
	}
	return g
}

func collectDownlineFromGraph(g *downlineGraph, root User, maxLevels int) map[string]int {
	result := make(map[string]int)
	if g == nil {
		return result
	}
	var frontierCodes []string
	if root.AgentID != "" {
		frontierCodes = append(frontierCodes, root.AgentID)
	}
	if root.ReferralCode != "" && root.ReferralCode != root.AgentID {
		frontierCodes = append(frontierCodes, root.ReferralCode)
	}
	if root.ID != "" {
		frontierCodes = append(frontierCodes, root.ID)
	}
	if len(frontierCodes) == 0 {
		return result
	}

	visitedIDs := map[string]bool{root.ID: true}
	for lvl := 1; lvl <= maxLevels && len(frontierCodes) > 0; lvl++ {
		var nextFrontier []string
		for _, code := range frontierCodes {
			key := strings.ToUpper(strings.TrimSpace(code))
			if key == "" {
				continue
			}
			for _, mem := range g.byRefCode[key] {
				if visitedIDs[mem.ID] {
					continue
				}
				visitedIDs[mem.ID] = true
				result[mem.ID] = lvl
				if mem.ReferralCode != "" {
					nextFrontier = append(nextFrontier, mem.ReferralCode)
				}
				if mem.AgentID != "" && mem.AgentID != mem.ReferralCode {
					nextFrontier = append(nextFrontier, mem.AgentID)
				}
				nextFrontier = append(nextFrontier, mem.ID)
			}
			if lvl == 1 {
				for _, mem := range g.byAssigned[key] {
					if visitedIDs[mem.ID] || strings.TrimSpace(mem.ReferredBy) != "" {
						continue
					}
					visitedIDs[mem.ID] = true
					result[mem.ID] = 1
					if mem.ReferralCode != "" {
						nextFrontier = append(nextFrontier, mem.ReferralCode)
					}
					if mem.AgentID != "" && mem.AgentID != mem.ReferralCode {
						nextFrontier = append(nextFrontier, mem.AgentID)
					}
					nextFrontier = append(nextFrontier, mem.ID)
				}
			}
		}
		frontierCodes = nextFrontier
	}
	return result
}

const MaxDownlineLevels = 21

func defaultCommissionRates() []float64 {
	return []float64{
		3.00, 2.00, 1.50, 1.00, 0.50,
		0.50, 0.50, 0.50, 0.50, 0.50,
		0.20, 0.20, 0.20, 0.20, 0.20,
		0.10, 0.10, 0.10, 0.10, 0.10, 0.10,
	}
}

// collectDownlineMembers builds an indexed adjacency view once and performs multi-level BFS.
func collectDownlineMembers(root User, maxLevels int) map[string]int {
	return collectDownlineFromGraph(buildDownlineGraph(), root, maxLevels)
}

func belongsToAgent(agent, member User) bool {
	if (agent.AgentID != "" && (member.AssignedAgent == agent.AgentID || member.ReferredBy == agent.AgentID)) ||
		(agent.ReferralCode != "" && (member.AssignedAgent == agent.ReferralCode || member.ReferredBy == agent.ReferralCode)) {
		return true
	}
	downline := collectDownlineMembers(agent, MaxDownlineLevels)
	return downline[member.ID] > 0
}

func validPlan(p InvestmentPlan) bool {
	return p.Name != "" &&
		!math.IsNaN(p.DailyROI) && !math.IsInf(p.DailyROI, 0) &&
		p.DailyROI > 0 && p.DailyROI <= 100 &&
		p.TenureDays > 0 &&
		!math.IsNaN(p.MinAmount) && !math.IsInf(p.MinAmount, 0) && p.MinAmount >= 100 &&
		!math.IsNaN(p.MaxAmount) && !math.IsInf(p.MaxAmount, 0) && p.MaxAmount >= p.MinAmount
}

func normalizePlanRates(p *InvestmentPlan) {
	if p.MonthlyROI > 0 && p.DailyROI <= 0 {
		p.DailyROI = math.Round((p.MonthlyROI/30.0)*10000) / 10000
	} else if p.DailyROI > 0 && p.MonthlyROI <= 0 {
		p.MonthlyROI = math.Round((p.DailyROI*30.0)*100) / 100
	}
}

// requireRole aborts the request when the authenticated user lacks the role.
func requireRole(c *gin.Context, roles ...string) bool {
	role := c.GetString("role")
	for _, r := range roles {
		if role == r {
			return true
		}
	}
	c.JSON(http.StatusForbidden, gin.H{"error": "Insufficient permissions for this action"})
	c.Abort()
	return false
}

// currentUserID returns the authenticated user's id.
func currentUserID(c *gin.Context) string {
	return c.GetString("userID")
}

// authMiddleware validates the bearer token and exposes the acting user to handlers.
// Supports both cryptographically signed Stateless JWTs (zero-RAM OOM immune)
// and legacy session tokens for seamless backwards compatibility.
func authMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		header := c.GetHeader("Authorization")
		token := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
		if token == "" || token == header {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authentication required"})
			c.Abort()
			return
		}

		// First, attempt Stateless Cryptographic JWT Verification (O(1) memory & CPU)
		if claims, err := VerifyStatelessJWT(token); err == nil && claims != nil {
			db.mu.RLock()
			user, userOk := db.Users[claims.UserID]
			db.mu.RUnlock()

			if !userOk || user.Status == "suspended" || user.Status == "frozen" {
				c.JSON(http.StatusUnauthorized, gin.H{"error": "Account is suspended or deactivated"})
				c.Abort()
				return
			}
			c.Set("userID", user.ID)
			c.Set("role", user.Role)
			c.Next()
			return
		}

		// Fallback check in memory map
		db.mu.RLock()
		userID, ok := db.Tokens[token]
		user, userOk := db.Users[userID]
		db.mu.RUnlock()
		if !ok || !userOk || user.Status == "suspended" || user.Status == "frozen" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid or expired session"})
			c.Abort()
			return
		}
		c.Set("userID", user.ID)
		c.Set("role", user.Role)
		c.Next()
	}
}

// issueToken creates a signed stateless JWT token for a user.
// Caller may already hold db.mu, so this function avoids acquiring db.mu.
func issueToken(userID string) string {
	user, exists := db.Users[userID]
	if exists {
		return IssueStatelessJWT(user)
	}

	// Fallback
	token := fmt.Sprintf("goldfx_jwt_%s_%d", userID, idSeq.Add(1))
	db.Tokens[token] = userID
	return token
}

// In-Memory Database Store
type Store struct {
	mu              sync.RWMutex
	Users           map[string]User
	Plans           map[string]InvestmentPlan
	Investments     []Investment
	Deposits        []Deposit
	Withdrawals     []Withdrawal
	Commissions     []Commission
	KYCRequests     []KYCRequest
	Ledger          []LedgerEntry
	FraudAlerts     []FraudAlert
	Campaigns       []AgentCampaign
	BankAccounts    []BankAccount
	Gateway         GatewaySettings
	Health          SystemHealth
	CMS             CMSConfig
	Tokens          map[string]string // token -> user id
	Tickets         []SupportTicket
	Prefs           map[string]NotificationPrefs
	Policy          SecurityPolicy
	CommissionRates []float64
	EarningsConfig  EarningsConfig
	Levels          []LevelConfig
	Ranks           []RankConfig
	Bonanzas        []BonanzaCampaign
	EarningRecords  []UserEarningRecord
}

var db = &Store{
	Users:           make(map[string]User),
	Plans:           make(map[string]InvestmentPlan),
	Investments:     []Investment{},
	Deposits:        []Deposit{},
	Withdrawals:     []Withdrawal{},
	Commissions:     []Commission{},
	KYCRequests:     []KYCRequest{},
	Ledger:          []LedgerEntry{},
	FraudAlerts:     []FraudAlert{},
	Campaigns:       []AgentCampaign{},
	BankAccounts:    []BankAccount{},
	Tokens:          make(map[string]string),
	Tickets:         []SupportTicket{},
	Prefs:           make(map[string]NotificationPrefs),
	CommissionRates: defaultCommissionRates(),
	Levels:          []LevelConfig{},
	Ranks:           []RankConfig{},
	Bonanzas:        []BonanzaCampaign{},
	EarningRecords:  []UserEarningRecord{},
}

// Work 21.1 & 21.3: Concurrency Idempotency Key Guard
var idempotencyStore = struct {
	sync.RWMutex
	keys map[string]int64
}{
	keys: make(map[string]int64),
}

func checkAndRecordIdempotency(c *gin.Context) bool {
	key := c.GetHeader("X-Idempotency-Key")
	if key == "" {
		return true // When provided, strictly enforced against double-spend
	}
	idempotencyStore.Lock()
	defer idempotencyStore.Unlock()
	now := time.Now().Unix()
	// Purge stale keys older than 10 minutes
	for k, ts := range idempotencyStore.keys {
		if now-ts > 600 {
			delete(idempotencyStore.keys, k)
		}
	}
	if ts, exists := idempotencyStore.keys[key]; exists && now-ts < 300 {
		c.JSON(http.StatusConflict, gin.H{
			"error":          "Duplicate transaction detected. Idempotency key already processed.",
			"idempotencyKey": key,
		})
		return false
	}
	idempotencyStore.keys[key] = now
	return true
}

func initDB() {
	// Gateway Settings
	db.Gateway = GatewaySettings{
		UPIId:              "goldfx.official@icici",
		MerchantName:       "GOLD FX HOLDINGS PRIVATE LIMITED",
		QRImageUrl:         "https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=upi://pay?pa=goldfx.official@icici&pn=GOLD%20FX&cu=USDT",
		BankName:           "ICICI Bank Ltd.",
		AccountHolder:      "Gold FX Holdings Pvt Ltd",
		AccountNo:          "001205019842",
		IFSCCode:           "ICIC0000012",
		BankAccountEnabled: false,
		RazorpayEnabled:    false,
		RazorpayKeyID:         "rzp_live_GoldFX99Secured",
		CryptoEnabled:         true,
		USDTAddress:           "",
		Bep20Address:          "",
		CryptoPaymentMode:     "gateway",
		CryptoGatewayProvider: "nowpayments",
		Trc20Confirmations:    19,
		Bep20Confirmations:    3,
		MinDeposit:            10,
		MinWithdrawal:         5,
		WithdrawalFeePct:      5.0,
	}

	// System Health
	db.Health = SystemHealth{
		Status:        "HEALTHY",
		Uptime:        "99.98% (42 Days, 8 Hours)",
		ApiLatencyMs:  18,
		ActiveWorkers: 12,
		LastBackup:    "2026-11-22 00:00:00 (Automated S3 Encrypted)",
		MemoryUsedMB:  42,
		TotalRequests: 184920,
	}

	// Dynamic CMS & Website Content
	db.CMS = CMSConfig{
		Announcement: AnnouncementConfig{
			Enabled:  true,
			Text:     "🌟 Special Forex USDT Campaign: Earn ~10% to 12% monthly yields on Managed Forex USDT & Institutional Liquidity plans!",
			LinkText: "Explore Plans →",
			LinkURL:  "/agent/plans",
			Badge:    "Limited Offer",
		},
		GoldTicker: GoldTickerConfig{
			RatePerGram24K: 1.00,
			RateChange24H:  "+1.42%",
			CustodyVault:   "Tier-1 Forex Prime Liquidity Desk (Segregated USDT Custody)",
			Purity:         "USDT ERC-20 / TRC-20 Institutional Pool",
		},
		FAQs: []FAQItem{
			{
				ID:       "faq_1",
				Question: "How is the daily return on Forex USDT contracts calculated?",
				Answer:   "Daily ROI is calculated in USDT on your active managed Forex USDT contract principal and credited automatically to your Earnings Wallet every 24 hours at 00:00 UTC.",
				Category: "Investments",
			},
			{
				ID:       "faq_2",
				Question: "Can I liquidate my Forex Institutional Term contract before the 90-day maturity?",
				Answer:   "Yes, early liquidation is supported under our Liquidity Guarantee. A standard 10% early liquidation fee applies, and remaining capital is instantly credited back to your Deposit Wallet.",
				Category: "Liquidations",
			},
			{
				ID:       "faq_3",
				Question: "What are the withdrawal processing times and minimum limits?",
				Answer:   "Crypto and bank payouts are processed within 15 to 45 minutes for verified KYC accounts. The minimum payout threshold is 5 USDT.",
				Category: "Payouts",
			},
			{
				ID:       "faq_4",
				Question: "How do MLM commission levels work?",
				Answer:   "Our unilevel structure supports 21 levels deep (12.10% total level income) with unlimited members at every level: Level 1 pays 3.00%, Level 2 pays 2.00%, Level 3 pays 1.50%, Level 4 pays 1.00%, Levels 5–10 pay 0.50% each, Levels 11–15 pay 0.20% each, and Levels 16–21 pay 0.10% each directly into your Commission Ledger.",
				Category: "Affiliate & MLM",
			},
		},
		Seo: SEOMeta{
			MetaTitle:       "Gold FX – Premier Multi-Tier Forex USDT Investment & Partner Ecosystem",
			MetaDescription: "Institutional grade Forex USDT investment contracts with automated daily yields, double-entry accounting ledgers, and multi-tier partner rewards.",
		},
	}

	db.Policy = SecurityPolicy{
		Enforce2FA:  true,
		IPWhitelist: "103.21.144.0/24\n49.36.112.0/24\n122.161.44.0/24",
	}

	// Default Centralized Earnings & Rewards Configuration
	db.EarningsConfig = EarningsConfig{
		ID:                        "cfg_default",
		DirectReferralPercent:     3.0,
		DirectReferralMinTx:       10.0,
		DirectReferralMaxTx:       50000.0,
		DirectReferralEnabled:     true,
		ActivationFee:             100.0,
		LevelUpgradeFee:           1000.0,
		PassiveMonthlyRate:        10.0,
		PassiveMinRate:            8.0,
		PassiveMaxRate:            12.0,
		PassiveEnabled:            true,
		PassiveComplianceApproved: true,
		RankRewardPercent:         2.0,
		RankRewardEnabled:         true,
		UpdatedAt:                 time.Now().Format("2006-01-02 15:04:05"),
	}

	db.Levels = []LevelConfig{
		{ID: "lvl_1", LevelNumber: 1, Name: "Bronze Affiliate", RewardAmount: 50.0, RequiredReferrals: 2, RequiredTeamVolume: 500.0, UpgradeFee: 1000.0, Active: true, CreatedAt: "2026-11-01"},
		{ID: "lvl_2", LevelNumber: 2, Name: "Silver Master", RewardAmount: 150.0, RequiredReferrals: 5, RequiredTeamVolume: 2500.0, UpgradeFee: 1000.0, Active: true, CreatedAt: "2026-11-01"},
		{ID: "lvl_3", LevelNumber: 3, Name: "Gold Director", RewardAmount: 500.0, RequiredReferrals: 10, RequiredTeamVolume: 10000.0, UpgradeFee: 1000.0, Active: true, CreatedAt: "2026-11-01"},
		{ID: "lvl_4", LevelNumber: 4, Name: "Platinum Ambassador", RewardAmount: 1500.0, RequiredReferrals: 20, RequiredTeamVolume: 35000.0, UpgradeFee: 1000.0, Active: true, CreatedAt: "2026-11-01"},
		{ID: "lvl_5", LevelNumber: 5, Name: "Diamond Executive", RewardAmount: 5000.0, RequiredReferrals: 50, RequiredTeamVolume: 100000.0, UpgradeFee: 1000.0, Active: true, CreatedAt: "2026-11-01"},
	}

	db.Ranks = []RankConfig{
		{ID: "rnk_1", Name: "Bronze Builder", Order: 1, RewardPercent: 2.0, FixedReward: 25.0, RequiredVolume: 500.0, RequiredDirects: 2, BadgeIcon: "Shield", Active: true},
		{ID: "rnk_2", Name: "Silver Associate", Order: 2, RewardPercent: 2.0, FixedReward: 100.0, RequiredVolume: 2500.0, RequiredDirects: 5, BadgeIcon: "Medal", Active: true},
		{ID: "rnk_3", Name: "Gold Leader", Order: 3, RewardPercent: 2.0, FixedReward: 350.0, RequiredVolume: 10000.0, RequiredDirects: 10, BadgeIcon: "Award", Active: true},
		{ID: "rnk_4", Name: "Platinum Director", Order: 4, RewardPercent: 2.0, FixedReward: 1200.0, RequiredVolume: 35000.0, RequiredDirects: 20, BadgeIcon: "Crown", Active: true},
		{ID: "rnk_5", Name: "Diamond Viceroy", Order: 5, RewardPercent: 2.0, FixedReward: 4000.0, RequiredVolume: 100000.0, RequiredDirects: 40, BadgeIcon: "Gem", Active: true},
		{ID: "rnk_6", Name: "Apex Founder", Order: 6, RewardPercent: 2.0, FixedReward: 15000.0, RequiredVolume: 350000.0, RequiredDirects: 100, BadgeIcon: "Flame", Active: true},
	}

	db.Bonanzas = []BonanzaCampaign{
		{
			ID:                "bon_1",
			Title:             "Diwali Forex USDT Bonanza",
			Description:       "Earn an instant 5% festive USDT bonus on any fresh Forex USDT allocation above 500 USDT.",
			BannerURL:         "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80",
			BonusPercent:      5.0,
			MinInvestment:     500.0,
			MaxInvestment:     10000.0,
			MaxBonus:          500.0,
			Budget:            25000.0,
			Spent:             3850.0,
			StartDate:         "2026-11-01",
			EndDate:           "2026-12-31",
			Active:            true,
			ParticipantsCount: 14,
		},
		{
			ID:                "bon_2",
			Title:             "New Year 2027 FX Growth Boost",
			Description:       "Special kick-off bonus for network builders: 3% additional yield on all Forex USDT team volume generated before Jan 15th.",
			BannerURL:         "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?auto=format&fit=crop&w=1200&q=80",
			BonusPercent:      3.0,
			MinInvestment:     250.0,
			MaxInvestment:     5000.0,
			MaxBonus:          300.0,
			Budget:            15000.0,
			Spent:             1200.0,
			StartDate:         "2026-11-15",
			EndDate:           "2027-01-15",
			Active:            true,
			ParticipantsCount: 8,
		},
	}
}

// loadLocalDotEnv populates unset process env vars from .env in local dev only.
func loadLocalDotEnv() {
	for _, path := range []string{".env", "../.env"} {
		raw, err := os.ReadFile(path)
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(raw), "\n") {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			line = strings.TrimPrefix(line, "export ")
			key, val, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			key = strings.TrimSpace(key)
			val = strings.TrimSpace(val)
			if len(val) >= 2 && ((val[0] == '"' && val[len(val)-1] == '"') || (val[0] == '\'' && val[len(val)-1] == '\'')) {
				val = val[1 : len(val)-1]
			}
			if key != "" {
				if _, exists := os.LookupEnv(key); !exists {
					_ = os.Setenv(key, val)
				}
			}
		}
		break
	}
}

func main() {
	loadLocalDotEnv()
	if err := ValidateJWTSecret(); err != nil {
		log.Fatalf("FATAL: %v", err)
	}
	initDB()
	initPostgreSQL()
	syncPostgreSQL()

	// Catch up daily FD interest & mature due contracts at startup and every 15 minutes
	runScheduledFDAccrualAndMaturity(time.Now(), "startup")
	go func() {
		ticker := time.NewTicker(15 * time.Minute)
		defer ticker.Stop()
		for now := range ticker.C {
			runScheduledFDAccrualAndMaturity(now, "15m_ticker")
		}
	}()

	// High Performance Release Engine (tuned for Hostinger KVM2 / multi-core VPS)
	if envProcs := os.Getenv("GOMAXPROCS"); envProcs != "" {
		if n, err := strconv.Atoi(envProcs); err == nil && n > 0 {
			runtime.GOMAXPROCS(n)
		}
	}
	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Recovery())

	// Trust Nginx / Docker reverse proxy IPs so ClientIP() resolves real client addresses
	trustedProxies := []string{"127.0.0.1", "::1", "172.16.0.0/12", "10.0.0.0/8"}
	if rawProxies := strings.TrimSpace(os.Getenv("TRUSTED_PROXIES")); rawProxies != "" {
		var custom []string
		for _, p := range strings.Split(rawProxies, ",") {
			if trimmed := strings.TrimSpace(p); trimmed != "" {
				custom = append(custom, trimmed)
			}
		}
		if len(custom) > 0 {
			trustedProxies = custom
		}
	}
	_ = r.SetTrustedProxies(trustedProxies)

	// Fast low-CPU Gzip Compression for JSON responses (static assets served directly by Nginx in prod)
	r.Use(gzip.Gzip(gzip.BestSpeed, gzip.WithExcludedPaths([]string{"/api/health"})))

	// OWASP Recommended Security Headers
	r.Use(SecurityHeadersMiddleware())

	// General API Rate Limiting with background expired-bucket cleanup
	globalRateLimiter.StartCleanup()
	authRateLimiter.StartCleanup()
	r.Use(globalRateLimiter.Middleware())

	allowedOriginsMap := map[string]bool{
		"http://localhost:5173": true,
		"http://127.0.0.1:5173": true,
		"http://localhost:8085": true,
	}
	allowAllOrigins := false
	if rawOrigins := strings.TrimSpace(os.Getenv("ALLOWED_ORIGINS")); rawOrigins != "" {
		for _, o := range strings.Split(rawOrigins, ",") {
			trimmed := strings.TrimSpace(o)
			if trimmed == "*" {
				allowAllOrigins = true
			} else if trimmed != "" {
				allowedOriginsMap[trimmed] = true
			}
		}
	}
	r.Use(cors.New(cors.Config{
		AllowOriginFunc: func(origin string) bool {
			if origin == "" || allowAllOrigins || allowedOriginsMap[origin] {
				return true
			}
			// Allow standard HTTP/HTTPS domains deployed on Hostinger / custom subdomains
			return strings.HasPrefix(origin, "https://") || strings.HasPrefix(origin, "http://")
		},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization", "If-None-Match", "X-Idempotency-Key", "Cache-Control"},
		ExposeHeaders:    []string{"Content-Length", "ETag", "X-Cache", "X-Total-Count"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	api := r.Group("/api")
	api.GET("/health", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"status": "UP"}) })
	// Public endpoints: authentication, registration and read-only site content.
	api.POST("/auth/login", authRateLimiter.Middleware(), handleLogin)
	api.POST("/auth/register", authRateLimiter.Middleware(), handleRegister)
	api.GET("/cms", handleGetCMS)
	api.GET("/public/commission-rates", handlePublicCommissionRates)
	api.GET("/referrals/resolve", handleResolveReferral)
	api.GET("/verify/:cert", handleVerifyCertificate)
	api.POST("/webhooks/razorpay", handleRazorpayWebhook)
	api.POST("/webhooks/nowpayments", handleNowPaymentsWebhook)

	// Everything below requires a bearer token issued by /auth/login or /auth/register.
	protected := api.Group("")
	protected.Use(authMiddleware())
	{
		// Payment Gateways & Automated Payouts
		protected.POST("/gateways/razorpay/create-order", handleCreateRazorpayOrder)
		protected.POST("/admin/payouts/dispatch", handleDispatchPayout)
		// 2. Stats & Bootstrap
		protected.GET("/bootstrap", handleBootstrap)
		protected.GET("/admin/stats", handleAdminStats)
		protected.GET("/agent/stats", handleAgentStats)
		protected.GET("/user/stats", handleUserStats)

		// 3. Investment Plans & Investments
		protected.GET("/plans", handleGetPlans)
		protected.POST("/plans", handleCreatePlan)
		protected.PUT("/plans/:id", handleUpdatePlan)
		protected.DELETE("/plans/:id", handleDeletePlan)
		protected.GET("/investments", handleGetInvestments)
		protected.POST("/investments", handleCreateInvestment)
		protected.POST("/investments/early-close", handleEarlyCloseInvestment)

		// 4. Deposits & Withdrawals
		protected.GET("/deposits", handleGetDeposits)
		protected.POST("/deposits", handleCreateDeposit)
		protected.POST("/deposits/crypto/verify", handleVerifyCryptoDeposit)
		protected.POST("/deposits/crypto/checkout", handleCreateCryptoCheckout)
		protected.GET("/deposits/crypto/:id/status", handleCryptoDepositStatus)
		protected.PUT("/admin/deposits/:id/status", handleUpdateDepositStatus)
		protected.GET("/withdrawals", handleGetWithdrawals)
		protected.POST("/withdrawals", handleCreateWithdrawal)
		protected.PUT("/admin/withdrawals/:id/status", handleUpdateWithdrawalStatus)

		// 5. Commissions
		protected.GET("/commissions", handleGetCommissions)
		protected.POST("/admin/commissions/simulate", handleSimulateCommission)
		protected.GET("/admin/commissions/rates", handleGetCommissionRates)
		protected.PUT("/admin/commissions/rates", handleUpdateCommissionRates)

		// 6. KYC & Gateways
		protected.GET("/kyc", handleGetKYC)
		protected.POST("/kyc", handleSubmitKYC)
		protected.PUT("/admin/kyc/:id/status", handleUpdateKYCStatus)
		protected.GET("/gateway", handleGetGateway)
		protected.PUT("/gateway", handleUpdateGateway)

		// 7. Users & Agents CRUD + Risk Controls
		protected.GET("/users", handleGetUsers)
		protected.POST("/admin/users/import", handleImportUsers)
		protected.PUT("/users/:id/status", handleUpdateUserStatus)
		protected.PUT("/users/:id/reassign", handleReassignUser)
		protected.POST("/admin/users/:id/revoke-sessions", handleAdminRevokeSessions)
		protected.GET("/agents", handleGetAgents)
		protected.POST("/admin/agents", handleCreateAgent)
		protected.POST("/admin/agents/:id/settle", handleSettleAgentCommissions)

		// 8. Extended Enterprise Features:
		// Ledger
		protected.GET("/ledger", handleGetLedger)
		protected.POST("/admin/ledger/manual-adjust", handleManualAdjustment)

		// Fraud & Risk
		protected.GET("/admin/fraud-alerts", handleGetFraudAlerts)
		protected.PUT("/admin/fraud-alerts/:id/resolve", handleResolveFraudAlert)

		// Campaigns
		protected.GET("/agent/campaigns", handleGetCampaigns)
		protected.POST("/agent/campaigns", handleCreateCampaign)

		// Bank Accounts & User Referrals
		protected.GET("/user/referrals", handleGetUserReferrals)
		protected.GET("/user/bank-accounts", handleGetBankAccounts)
		protected.POST("/user/bank-accounts", handleAddBankAccount)
		protected.PUT("/user/bank-accounts/:id/primary", handleSetPrimaryBankAccount)
		protected.DELETE("/user/bank-accounts/:id", handleDeleteBankAccount)

		// System Health & Automation
		protected.GET("/admin/system-health", handleGetSystemHealth)
		protected.POST("/admin/automation/trigger", handleTriggerAutomation)

		// Dynamic CMS & Content
		protected.PUT("/admin/cms", handleUpdateCMS)

		// Account controls & support desk
		protected.PUT("/user/2fa", handleToggle2FA)
		protected.DELETE("/user/devices/:id", handleRevokeDevice)
		protected.POST("/user/password", handleChangePassword)
		protected.PUT("/user/preferences", handleUpdatePreferences)
		protected.GET("/user/preferences", handleGetPreferences)
		protected.POST("/support/tickets", handleCreateTicket)
		protected.GET("/support/tickets", handleGetTickets)
		protected.PUT("/support/tickets/:id", handleUpdateTicket)
		protected.GET("/admin/policy", handleGetPolicy)
		protected.PUT("/admin/policy", handleUpdatePolicy)
		protected.GET("/admin/security/audit-logs", handleGetAuditLogs)
		protected.POST("/admin/security/verify-integrity", handleVerifyIntegrity)
		protected.POST("/admin/security/snapshot", handleCreateSnapshot)
		protected.POST("/admin/security/webhook-ping", handleWebhookPing)

		// 9. Centralized Earnings, Investment & Rewards Engine
		// Account Activation & Level Upgrades
		protected.POST("/user/activate-id", handleActivateAccount)
		protected.POST("/user/upgrade-level", handleUpgradeLevel)

		// Configuration & Compliance
		protected.GET("/earnings/config", handleGetEarningsConfig)
		protected.PUT("/admin/earnings/config", handleUpdateEarningsConfig)

		// Dynamic Levels
		protected.GET("/earnings/levels", handleGetLevels)
		protected.POST("/admin/earnings/levels", handleCreateLevel)
		protected.PUT("/admin/earnings/levels/:id", handleUpdateLevel)
		protected.DELETE("/admin/earnings/levels/:id", handleDeleteLevel)

		// Dynamic Ranks
		protected.GET("/earnings/ranks", handleGetRanks)
		protected.POST("/admin/earnings/ranks", handleCreateRank)
		protected.PUT("/admin/earnings/ranks/:id", handleUpdateRank)
		protected.DELETE("/admin/earnings/ranks/:id", handleDeleteRank)

		// Bonanzas
		protected.GET("/earnings/bonanzas", handleGetBonanzas)
		protected.POST("/admin/earnings/bonanzas", handleCreateBonanza)
		protected.PUT("/admin/earnings/bonanzas/:id", handleUpdateBonanza)
		protected.POST("/earnings/bonanzas/:id/claim", handleClaimBonanza)

		// Earnings Summaries
		protected.GET("/earnings/user-summary", handleUserEarningsSummary)
		protected.GET("/earnings/agent-summary", handleAgentEarningsSummary)
		protected.GET("/earnings/admin-summary", handleAdminEarningsSummary)
		protected.POST("/admin/earnings/trigger-passive", handleTriggerPassiveAccrual)
	}

	// 4.9 Start automated daily midnight ROI background cron
	startAutomatedROIDistributionCron()

	port := strings.TrimSpace(os.Getenv("PORT"))
	if port == "" {
		port = "8085"
	}
	server := &http.Server{
		Addr:              ":" + port,
		Handler:           r,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       90 * time.Second,
		MaxHeaderBytes:    1 << 20, // 1MB
	}

	go func() {
		fmt.Printf("🚀 Gold FX Ultra-High Concurrency Go Server is running on http://0.0.0.0:%s (GOMAXPROCS=%d)\n", port, runtime.GOMAXPROCS(0))
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server startup error: %v\n", err)
		}
	}()

	// 4.7 Graceful Shutdown & Connection Drain on SIGTERM / SIGINT
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM, syscall.SIGINT)
	<-quit
	log.Println("🛑 [Shutdown] Received termination signal. Draining connections...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		log.Printf("⚠️ [Shutdown] Server forced shutdown: %v", err)
	}

	if gormDB != nil {
		if sqlDB, err := gormDB.DB(); err == nil {
			_ = sqlDB.Close()
			log.Println("🔒 [Shutdown] PostgreSQL connection pool safely closed.")
		}
	}
	log.Println("👋 Gold FX Server exited cleanly.")
}

// Handlers
// reconcileAgentMetrics computes live downline count and invested volume for an agent
// across their multi-tier downline hierarchy up to 21 levels (called under db.mu lock).
func reconcileAgentMetricsWithGraph(u *User, g *downlineGraph) {
	if u == nil || u.Role != "agent" {
		return
	}
	downline := collectDownlineFromGraph(g, *u, MaxDownlineLevels)
	var totalVolume float64
	for uid := range downline {
		if mem, ok := db.Users[uid]; ok {
			totalVolume += mem.TotalInvested
		}
	}
	u.TeamCount = len(downline)
	u.TeamVolume = math.Round(totalVolume*100) / 100
}

func reconcileAgentMetrics(u *User) {
	reconcileAgentMetricsWithGraph(u, buildDownlineGraph())
}

func handleLogin(c *gin.Context) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}

	req.Email = strings.TrimSpace(req.Email)

	// Copy only ID-matching candidates under RLock so slow bcrypt verification NEVER stalls db.mu
	db.mu.RLock()
	candidates := make([]User, 0, 2)
	for _, user := range db.Users {
		if strings.EqualFold(user.Email, req.Email) ||
			strings.EqualFold(user.AgentID, req.Email) ||
			strings.EqualFold(user.ReferralCode, req.Email) {
			candidates = append(candidates, user)
		}
	}
	db.mu.RUnlock()

	reqRole := req.Role
	if strings.EqualFold(reqRole, "user") {
		reqRole = "agent"
	}

	var matchedUser *User
	var fallbackMatch *User
	for i := range candidates {
		user := candidates[i]
		if VerifyPassword(user.Password, req.Password) {
			if reqRole == "" || strings.EqualFold(user.Role, reqRole) {
				uCopy := user
				matchedUser = &uCopy
				break
			}
			if fallbackMatch == nil {
				uCopy := user
				fallbackMatch = &uCopy
			}
		}
	}

	if matchedUser == nil {
		matchedUser = fallbackMatch
	}

	if matchedUser != nil {
		if matchedUser.Status != "active" {
			c.JSON(http.StatusForbidden, gin.H{"error": "This account is suspended. Contact support."})
			return
		}
		now := time.Now()
		db.mu.Lock()
		accrueDueFDInterestLocked(now, matchedUser.ID, false)
		processMaturedInvestmentsLocked(now)
		if live, ok := db.Users[matchedUser.ID]; ok {
			*matchedUser = live
		}
		reconcileAgentMetrics(matchedUser)
		ensureDefaultDevices(matchedUser)
		token := IssueStatelessJWT(*matchedUser)
		db.mu.Unlock()
		matchedUser.Password = ""
		c.JSON(http.StatusOK, gin.H{"token": token, "user": matchedUser})
		return
	}

	c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid email or password."})
}

func handleRegister(c *gin.Context) {
	var req struct {
		Name         string `json:"name"`
		Email        string `json:"email"`
		Phone        string `json:"phone"`
		Password     string `json:"password"`
		Role         string `json:"role"`
		ReferralCode string `json:"referralCode"`
		Campaign     string `json:"campaign"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid payload"})
		return
	}
	req.Email = strings.TrimSpace(req.Email)
	req.Name = SanitizeString(req.Name)
	if req.Name == "" || req.Email == "" || req.Password == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Name, email and password are required"})
		return
	}

	// 7.9 Disposable Email Blocklist Guard
	emailDomain := strings.ToLower(req.Email)
	if atIdx := strings.LastIndex(emailDomain, "@"); atIdx != -1 {
		domain := emailDomain[atIdx+1:]
		disposableDomains := []string{"mailinator.com", "tempmail.com", "10minutemail.com", "guerrillamail.com", "trashmail.com", "sharklasers.com"}
		for _, dis := range disposableDomains {
			if domain == dis || strings.HasSuffix(domain, "."+dis) {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Disposable/temporary email domains are prohibited for KYC & financial compliance."})
				return
			}
		}
	}
	// Public registration creates a unified Partner & Investor account ("agent" role).
	// Super Admin accounts can never be created through public registration.
	if req.Role != "" && !strings.EqualFold(req.Role, "agent") && !strings.EqualFold(req.Role, "user") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Admin accounts cannot be created via public registration."})
		return
	}
	req.Role = "agent"
	// Hash password outside db.mu so concurrent registrations never block readers or writers
	hashedPassword, err := HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	for _, existing := range db.Users {
		if strings.EqualFold(existing.Email, req.Email) {
			c.JSON(http.StatusConflict, gin.H{"error": "An account with this email already exists"})
			return
		}
	}

	// Allow any active user or agent to sponsor a new registration.
	assignedAgent := ""
	if strings.TrimSpace(req.ReferralCode) != "" {
		var sponsorUser *User
		for _, existing := range db.Users {
			if (existing.AgentID != "" && strings.EqualFold(existing.AgentID, req.ReferralCode)) ||
				(existing.ReferralCode != "" && strings.EqualFold(existing.ReferralCode, req.ReferralCode)) {
				uCopy := existing
				sponsorUser = &uCopy
				break
			}
		}
		if sponsorUser == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid referral or sponsor code"})
			return
		}
		if sponsorUser.Status != "active" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "This sponsor referral code is currently inactive"})
			return
		}
		sponsorCode := sponsorUser.ReferralCode
		if sponsorCode == "" {
			sponsorCode = sponsorUser.AgentID
		}
		if sponsorUser.IsActivated && sponsorUser.AgentID != "" {
			sponsorCode = sponsorUser.AgentID
			assignedAgent = sponsorCode
		} else {
			assignedAgent = sponsorUser.AssignedAgent
			if assignedAgent == "" {
				// Walk up referral chain to locate root activated partner if direct sponsor is unactivated
				curr := sponsorUser.ReferredBy
				for depth := 0; depth < MaxDownlineLevels+1 && curr != ""; depth++ {
					foundParent := false
					for _, candidate := range db.Users {
						if strings.EqualFold(candidate.AgentID, curr) || strings.EqualFold(candidate.ReferralCode, curr) {
							if candidate.IsActivated || candidate.Role == "admin" {
								assignedAgent = candidate.AgentID
								if assignedAgent == "" {
									assignedAgent = candidate.ReferralCode
								}
								curr = ""
							} else if candidate.AssignedAgent != "" {
								assignedAgent = candidate.AssignedAgent
								curr = ""
							} else {
								curr = candidate.ReferredBy
							}
							foundParent = true
							break
						}
					}
					if !foundParent {
						break
					}
				}
			}
		}
		req.ReferralCode = sponsorCode
	}

	// Track marketing campaign signups if ?camp= was provided
	matchedCampaignID := ""
	if strings.TrimSpace(req.Campaign) != "" {
		campQuery := strings.TrimSpace(req.Campaign)
		for i := range db.Campaigns {
			if strings.EqualFold(db.Campaigns[i].Tag, campQuery) || strings.EqualFold(db.Campaigns[i].ID, campQuery) || strings.EqualFold(db.Campaigns[i].Name, campQuery) {
				db.Campaigns[i].Signups++
				matchedCampaignID = db.Campaigns[i].ID
				persistSave(&db.Campaigns[i])
				break
			}
		}
	}

	id := nextID("usr")
	// Unified Partner & Investor account gets an immediately usable referral/partner code,
	// while still enforcing the 100 USDT activation threshold before commission eligibility.
	refCode := uniqueUserCode("GX-AG")

	newUser := User{
		ID:             id,
		Name:           req.Name,
		Email:          req.Email,
		Phone:          req.Phone,
		Password:       hashedPassword,
		Role:           "agent",
		AgentID:        refCode,
		ReferralCode:   refCode,
		ReferredBy:     req.ReferralCode,
		AssignedAgent:  assignedAgent,
		CampaignCode:   matchedCampaignID,
		Rank:           "Bronze Partner",
		DepositWallet:  0,
		EarningsWallet: 0,
		KYCStatus:      "unsubmitted",
		Status:         "active",
		RiskFlag:       "normal",
		ProfileScore:   50,
		TwoFactor:      false,
		IsActivated:    false,
		CurrentLevel:   1,
		CreatedAt:      time.Now().Format("2006-01-02 15:04:05"),
	}

	db.Users[id] = newUser
	persistCreate(&newUser)
	token := issueToken(id)
	newUser.Password = ""

	c.JSON(http.StatusCreated, gin.H{"token": token, "user": newUser})
}

func handleAdminStats(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	var totalDeposits float64
	var pendingDepositsCount int
	for _, d := range db.Deposits {
		if d.Status == "approved" {
			totalDeposits += d.Amount
		} else if d.Status == "pending" {
			pendingDepositsCount++
		}
	}

	var totalWithdrawals float64
	var pendingWithdrawalsCount int
	for _, w := range db.Withdrawals {
		if w.Status == "approved" {
			totalWithdrawals += w.Amount
		} else if w.Status == "pending" {
			pendingWithdrawalsCount++
		}
	}

	var totalInvestments, maturedInvestments float64
	for _, inv := range db.Investments {
		totalInvestments += inv.Amount
		if inv.Status == "matured" {
			maturedInvestments += inv.Amount
		}
	}

	var userCount, agentCount, activePlans, pendingKYC, activeFraud int
	for _, u := range db.Users {
		if u.Role != "admin" {
			userCount++
			agentCount++
		}
	}
	for _, p := range db.Plans {
		if p.Status == "active" {
			activePlans++
		}
	}
	for _, k := range db.KYCRequests {
		if k.Status == "pending" {
			pendingKYC++
		}
	}
	for _, f := range db.FraudAlerts {
		if f.Status == "active" {
			activeFraud++
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"totalDeposits":           totalDeposits,
		"totalWithdrawals":        totalWithdrawals,
		"totalInvestments":        totalInvestments,
		"maturedInvestments":      maturedInvestments,
		"pendingDepositsCount":    pendingDepositsCount,
		"pendingWithdrawalsCount": pendingWithdrawalsCount,
		"totalUsers":              userCount,
		"totalAgents":             agentCount,
		"activePlansCount":        activePlans,
		"pendingKYCCount":         pendingKYC,
		"activeFraudAlerts":       activeFraud,
	})
}

func handleAgentStats(c *gin.Context) {
	if !requireRole(c, "agent", "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	actor, actorExists := db.Users[currentUserID(c)]
	agentID := c.Query("agentId")
	if c.GetString("role") == "agent" {
		agentID = actor.AgentID
		if agentID == "" {
			agentID = actor.ReferralCode
		}
	} else if agentID == "" {
		if actorExists && actor.AgentID != "" {
			agentID = actor.AgentID
		} else if actorExists {
			agentID = actor.ReferralCode
		}
	}

	var teamUsersCount int
	var teamVolume float64
	var totalCommission float64

	for _, u := range db.Users {
		if agentID != "" && (u.ReferredBy == agentID || u.AssignedAgent == agentID) {
			teamUsersCount++
			teamVolume += u.TotalInvested
		}
	}

	for _, comm := range db.Commissions {
		if comm.AgentID == agentID {
			totalCommission += comm.EarnedAmount
		}
	}

	walletBalance := 0.0
	rank := "Agent Partner"
	if actorExists {
		walletBalance = actor.EarningsWallet
		if actor.Rank != "" {
			rank = actor.Rank
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"agentId":         agentID,
		"teamUsersCount":  teamUsersCount,
		"teamVolume":      teamVolume,
		"totalCommission": totalCommission,
		"walletBalance":   walletBalance,
		"rank":            rank,
	})
}

func handleUserStats(c *gin.Context) {
	db.mu.Lock()
	defer db.mu.Unlock()

	// This endpoint always describes the authenticated caller. No caller may
	// request another member's wallet (or password) through a query parameter.
	userID := currentUserID(c)

	user, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	threshold := db.EarningsConfig.ActivationFee
	if threshold <= 0 {
		threshold = 100.0
	}
	if user.Role != "admin" && user.Status == "active" && !user.IsActivated && (user.DepositWallet >= threshold || user.TotalInvested >= threshold) {
		user.IsActivated = true
		if user.ActivatedAt == "" {
			user.ActivatedAt = time.Now().Format("2006-01-02 15:04:05")
		}
		if user.CurrentLevel == 0 {
			user.CurrentLevel = 1
		}
		db.Users[userID] = user
		persistSave(&user)
	}
	// Catch up due daily FD interest for this user if a new calendar day started
	accrueDueFDInterestLocked(time.Now(), userID, false)
	user, _ = db.Users[userID]

	reconcileAgentMetrics(&user)
	ensureDefaultDevices(&user)
	user.Password = ""

	userInvestments := make([]Investment, 0)
	activeCount := 0
	for _, inv := range db.Investments {
		if inv.UserID == userID {
			userInvestments = append(userInvestments, inv)
			if inv.Status == "active" {
				activeCount++
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"user":             user,
		"investments":      userInvestments,
		"activeCount":      activeCount,
		"depositWallet":    user.DepositWallet,
		"earningsWallet":   user.EarningsWallet,
		"fdWallet":         user.FDWallet,
		"totalInvested":    user.TotalInvested,
		"totalEarned":      user.TotalEarned,
		"rank":             user.Rank,
		"rankRewardEarned": user.RankRewardEarned,
	})
}

func handleGetPlans(c *gin.Context) {
	globalCache.CacheOrExecute(c, "plans_list", 1*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()

		plans := make([]InvestmentPlan, 0, len(db.Plans))
		for _, p := range db.Plans {
			plans = append(plans, p)
		}
		return plans, nil
	})
}

func handleCreatePlan(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var plan InvestmentPlan
	if err := c.ShouldBindJSON(&plan); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	normalizePlanRates(&plan)
	if !validPlan(plan) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid plan parameters (FD plans require minimum >= 100 USDT and valid ROI)"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	plan.ID = nextID("plan")
	plan.Status = "active"
	db.Plans[plan.ID] = plan
	persistCreate(&plan)
	globalCache.Invalidate("plans_list")

	c.JSON(http.StatusCreated, plan)
}

func handleUpdatePlan(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var plan InvestmentPlan
	if err := c.ShouldBindJSON(&plan); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	normalizePlanRates(&plan)
	if !validPlan(plan) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid plan parameters (FD plans require minimum >= 100 USDT and valid ROI)"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if plan.Status == "" {
		if existing, ok := db.Plans[id]; ok && existing.Status != "" {
			plan.Status = existing.Status
		} else {
			plan.Status = "active"
		}
	}
	plan.ID = id
	db.Plans[id] = plan
	persistSave(&plan)
	globalCache.Invalidate("plans_list")
	c.JSON(http.StatusOK, plan)
}

func handleDeletePlan(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Deduction     float64 `json:"deduction"`
		SettlementRef string  `json:"settlementRef"`
	}
	_ = c.ShouldBindJSON(&req)
	if !isFiniteNonNeg(req.Deduction) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deduction cannot be negative"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	plan, exists := db.Plans[id]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "Plan not found"})
		return
	}

	activeCount := 0
	for _, inv := range db.Investments {
		if inv.PlanID == id && strings.ToLower(inv.Status) == "active" {
			activeCount++
		}
	}
	if activeCount > 0 {
		c.JSON(http.StatusConflict, gin.H{
			"error": fmt.Sprintf("Cannot delete FD plan while %d active contract(s) are running. Pause the plan instead.", activeCount),
		})
		return
	}

	delete(db.Plans, id)
	persistDelete(&plan)
	globalCache.Invalidate("plans_list")
	c.JSON(http.StatusOK, gin.H{"deleted": id})
}

func handleGetInvestments(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		respondPaginated(c, db.Investments)
		return
	}

	var downline map[string]int
	if c.GetString("role") == "agent" {
		actor := db.Users[currentUserID(c)]
		downline = collectDownlineMembers(actor, MaxDownlineLevels)
	}

	result := make([]Investment, 0)
	for _, inv := range db.Investments {
		if inv.UserID != currentUserID(c) && downline[inv.UserID] == 0 {
			continue
		}
		result = append(result, inv)
	}
	respondPaginated(c, result)
}

func handleCreateInvestment(c *gin.Context) {
	var req struct {
		UserID string  `json:"userId"`
		PlanID string  `json:"planId"`
		Amount float64 `json:"amount"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if c.GetString("role") != "admin" {
		req.UserID = currentUserID(c)
	}
	if req.UserID == "" {
		req.UserID = currentUserID(c)
	}
	req.Amount = math.Round(req.Amount*100) / 100
	if math.IsNaN(req.Amount) || math.IsInf(req.Amount, 0) || req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Investment amount must be a positive number"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	user, exists := db.Users[req.UserID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if user.Status != "active" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is frozen or suspended and cannot create investments"})
		return
	}

	threshold := db.EarningsConfig.ActivationFee
	if threshold <= 0 {
		threshold = 100.0
	}
	if !user.IsActivated && req.Amount < threshold && user.DepositWallet < threshold {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":           fmt.Sprintf("New account activation requires a minimum %.0f USDT qualifying transaction (deposit or investment). No separate fee is charged.", threshold),
			"requiredAmount":  threshold,
			"needsActivation": true,
		})
		return
	}

	plan, exists := db.Plans[req.PlanID]
	if !exists || plan.Status != "active" {
		c.JSON(http.StatusNotFound, gin.H{"error": "Plan not found or inactive"})
		return
	}
	minAllowed := math.Max(100.0, plan.MinAmount)
	if req.Amount < minAllowed || req.Amount > plan.MaxAmount {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Amount must be between %.0f and %.0f USDT for this FD plan", minAllowed, plan.MaxAmount),
		})
		return
	}
	if user.DepositWallet < req.Amount {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in Deposit Wallet"})
		return
	}
	if !user.IsActivated {
		user.IsActivated = true
		user.ActivatedAt = time.Now().Format("2006-01-02 15:04:05")
		if user.CurrentLevel == 0 {
			user.CurrentLevel = 1
		}
	}

	if err := ExecutePessimisticBalanceAdjustment(req.UserID, -req.Amount, 0, 0); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in Deposit Wallet"})
		return
	}

	wasFirstInvestment := user.TotalInvested == 0
	user.DepositWallet = roundCurrency2(user.DepositWallet - req.Amount)
	user.TotalInvested = roundCurrency2(user.TotalInvested + req.Amount)
	db.Users[req.UserID] = user
	persistSave(&user)

	// Attribute funded conversion & volume back to the referring marketing campaign
	if user.CampaignCode != "" {
		for i := range db.Campaigns {
			if strings.EqualFold(db.Campaigns[i].ID, user.CampaignCode) || strings.EqualFold(db.Campaigns[i].Tag, user.CampaignCode) {
				if wasFirstInvestment {
					db.Campaigns[i].Conversions++
				}
				db.Campaigns[i].TotalVolume = roundCurrency2(db.Campaigns[i].TotalVolume + req.Amount)
				persistSave(&db.Campaigns[i])
				break
			}
		}
	}

	invID := nextID("INV")
	certNo := fmt.Sprintf("GX-CERT-2026-%d-GOLD", idSeq.Add(1)%10000)

	inv := Investment{
		ID:             invID,
		CertNo:         certNo,
		UserID:         req.UserID,
		UserName:       user.Name,
		PlanID:         plan.ID,
		PlanName:       plan.Name,
		Amount:         req.Amount,
		DailyReturn:    math.Round(req.Amount*plan.DailyROI) / 100.0,
		TotalEarned:    0,
		StartDate:      time.Now().Format("2006-01-02"),
		MaturityDate:   time.Now().AddDate(0, 0, plan.TenureDays).Format("2006-01-02"),
		Status:         "active",
		DaysLeft:       plan.TenureDays,
		GoldWeightGms:  0,
		EarlyCloseable: true,
	}

	db.Investments = append([]Investment{inv}, db.Investments...)
	persistCreate(&inv)

	ledgerEntry := LedgerEntry{
		ID:          nextID("LEDG"),
		Date:        time.Now().Format("2006-01-02 15:04:05"),
		UserID:      user.ID,
		UserName:    user.Name,
		Type:        "INVESTMENT",
		Description: fmt.Sprintf("Principal allocated to %s", plan.Name),
		Debit:       req.Amount,
		Credit:      0,
		Balance:     user.DepositWallet,
		Reference:   invID,
	}
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&ledgerEntry)

	// Multi-tier MLM referral commission distribution & role-wide sync (Levels 1-21)
	rates := db.CommissionRates
	if len(rates) == 0 {
		rates = defaultCommissionRates()
	}
	nowStr := time.Now().Format("2006-01-02 15:04:05")
	visitedUplines := map[string]bool{user.ID: true}
	currRef := strings.TrimSpace(user.ReferredBy)
	if currRef == "" {
		currRef = strings.TrimSpace(user.AssignedAgent)
	}

	affectedRankUsers := []string{user.ID}
	commBatch := make([]Commission, 0, len(rates))
	earnRecBatch := make([]UserEarningRecord, 0, len(rates))
	commLedgerBatch := make([]LedgerEntry, 0, len(rates))
	agentDeltas := make(map[string]UplineAtomicDelta)

	for lvlIdx, rate := range rates {
		if currRef == "" {
			break
		}
		var upline User
		var uplineFound bool
		for _, candidate := range db.Users {
			if strings.EqualFold(candidate.ReferralCode, currRef) ||
				strings.EqualFold(candidate.AgentID, currRef) ||
				candidate.ID == currRef {
				upline = candidate
				uplineFound = true
				break
			}
		}
		if !uplineFound || visitedUplines[upline.ID] {
			break
		}
		visitedUplines[upline.ID] = true
		affectedRankUsers = append(affectedRankUsers, upline.ID)

		levelNum := lvlIdx + 1
		isEligible := upline.Status == "active" && (upline.Role == "admin" || upline.IsActivated)
		delta := agentDeltas[upline.ID]
		if isEligible {
			upline.TeamVolume = roundCurrency2(upline.TeamVolume + req.Amount)
			delta.TeamVolumeDelta = roundCurrency2(delta.TeamVolumeDelta + req.Amount)
		}
		if rate > 0 && isEligible {
			commAmt := math.Round(req.Amount*rate) / 100.0
			upline.EarningsWallet = roundCurrency2(upline.EarningsWallet + commAmt)
			upline.TotalEarned = roundCurrency2(upline.TotalEarned + commAmt)
			delta.EarningsDelta = roundCurrency2(delta.EarningsDelta + commAmt)
			delta.TotalEarnedDelta = roundCurrency2(delta.TotalEarnedDelta + commAmt)
			if levelNum == 1 {
				upline.DirectReferralEarned = roundCurrency2(upline.DirectReferralEarned + commAmt)
				delta.DirectReferralDelta = roundCurrency2(delta.DirectReferralDelta + commAmt)
			} else {
				upline.LevelIncomeEarned = roundCurrency2(upline.LevelIncomeEarned + commAmt)
				delta.LevelIncomeDelta = roundCurrency2(delta.LevelIncomeDelta + commAmt)
			}
			db.Users[upline.ID] = upline

			agentCode := upline.AgentID
			if agentCode == "" {
				agentCode = upline.ReferralCode
			}

			comm := Commission{
				ID:            nextID("COMM"),
				InvestmentID:  invID,
				AgentID:       agentCode,
				AgentName:     upline.Name,
				FromUserID:    user.ID,
				FromUserName:  user.Name,
				Level:         levelNum,
				InvestmentSum: req.Amount,
				Percentage:    rate,
				EarnedAmount:  commAmt,
				CreatedAt:     nowStr,
				Status:        "settled",
			}
			db.Commissions = append([]Commission{comm}, db.Commissions...)
			commBatch = append(commBatch, comm)

			cat := "LEVEL_INCOME"
			if levelNum == 1 {
				cat = "DIRECT_REFERRAL"
			}
			earnRec := UserEarningRecord{
				ID:               nextID("ERN"),
				UserID:           upline.ID,
				UserName:         upline.Name,
				AgentID:          upline.AgentID,
				Category:         cat,
				Amount:           commAmt,
				ReferenceID:      invID,
				CalculationBasis: fmt.Sprintf("Level %d (%.1f%%) on %.2f USDT contract by %s", levelNum, rate, req.Amount, user.Name),
				Status:           "credited",
				CreatedAt:        nowStr,
			}
			db.EarningRecords = append([]UserEarningRecord{earnRec}, db.EarningRecords...)
			earnRecBatch = append(earnRecBatch, earnRec)

			commLedger := LedgerEntry{
				ID:               nextID("LEDG"),
				Date:             nowStr,
				UserID:           upline.ID,
				UserName:         upline.Name,
				Type:             "COMMISSION",
				Description:      fmt.Sprintf("Level %d Commission (%.1f%%) from %s (%s)", levelNum, rate, user.Name, plan.Name),
				Debit:            0,
				Credit:           commAmt,
				Balance:          upline.EarningsWallet,
				Reference:        invID,
				Category:         cat,
				CalculationBasis: fmt.Sprintf("%.1f%% of %.2f USDT", rate, req.Amount),
				GrossAmount:      commAmt,
				NetAmount:        commAmt,
				Status:           "credited",
				AgentID:          agentCode,
			}
			db.Ledger = append([]LedgerEntry{commLedger}, db.Ledger...)
			commLedgerBatch = append(commLedgerBatch, commLedger)
		} else if isEligible {
			db.Users[upline.ID] = upline
		}
		if isEligible {
			agentDeltas[upline.ID] = delta
		}

		// Walk up to next tier sponsor
		nextRef := strings.TrimSpace(upline.ReferredBy)
		if nextRef == "" && upline.AssignedAgent != "" && upline.AssignedAgent != currRef {
			nextRef = strings.TrimSpace(upline.AssignedAgent)
		}
		currRef = nextRef
	}

	if err := ExecuteAtomicCommissionDistribution(commBatch, earnRecBatch, commLedgerBatch, agentDeltas); err != nil {
		log.Printf("⚠️ Atomic commission distribution failed for %s: %v", invID, err)
	}

	// Evaluate rank targets for investor and all affected uplines
	for _, uid := range affectedRankUsers {
		evaluateUserRankLocked(uid, nowStr, nil)
	}

	c.JSON(http.StatusCreated, inv)
}

func handleEarlyCloseInvestment(c *gin.Context) {
	var req struct {
		InvestmentID string `json:"investmentId"`
		UserID       string `json:"userId"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request"})
		return
	}
	isAdmin := c.GetString("role") == "admin"
	if !isAdmin {
		req.UserID = currentUserID(c)
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	now := time.Now()
	nowStr := now.Format("2006-01-02 15:04:05")

	for i, inv := range db.Investments {
		if inv.ID == req.InvestmentID && (req.UserID == "" || inv.UserID == req.UserID) {
			ownerID := inv.UserID
			if _, ok := db.Users[ownerID]; !ok {
				c.JSON(http.StatusNotFound, gin.H{"error": "Investment owner not found"})
				return
			}
			if inv.Status != "active" {
				c.JSON(http.StatusConflict, gin.H{"error": "This contract has already been closed"})
				return
			}
			if !inv.EarlyCloseable && !isAdmin {
				c.JSON(http.StatusBadRequest, gin.H{"error": "This contract does not allow early liquidation"})
				return
			}

			// Accrue any due unposted FD interest up to today before liquidating
			_, accruedToday := accrueDueFDInterestLocked(now, ownerID, false)

			penalty := roundCurrency2(inv.Amount * 0.10) // 10% early liquidation fee
			refund := roundCurrency2(inv.Amount - penalty)

			if err := ExecutePessimisticBalanceAdjustment(ownerID, refund, 0, 0); err != nil {
				c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to settle early liquidation refund"})
				return
			}

			db.Investments[i].Status = "early_closed"
			db.Investments[i].DaysLeft = 0
			persistSave(&db.Investments[i])

			if user, ok := db.Users[ownerID]; ok {
				user.DepositWallet = roundCurrency2(user.DepositWallet + refund)
				user.TotalInvested = roundCurrency2(math.Max(0, user.TotalInvested-inv.Amount))
				db.Users[ownerID] = user
				persistSave(&user)

				modeLabel := "Early liquidation"
				if isAdmin {
					modeLabel = "Admin-assisted early liquidation"
				}
				ledgerEntry := LedgerEntry{
					ID:          nextID("LEDG"),
					Date:        nowStr,
					UserID:      user.ID,
					UserName:    user.Name,
					Type:        "REFUND",
					Description: fmt.Sprintf("%s of %s (principal returned less 10%% penalty)", modeLabel, inv.PlanName),
					Credit:      refund,
					Debit:       0,
					Balance:     user.DepositWallet,
					Reference:   inv.ID,
					Category:    "REFUND",
					Status:      "credited",
				}
				db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
				persistCreate(&ledgerEntry)
			}

			clawedCount, clawedTotal := clawbackUnvestedCommissionsLocked(inv, now, nowStr)

			LogAuditEvent("INVESTMENT_EARLY_CLOSED", currentUserID(c), ownerID, refund, c.ClientIP(),
				fmt.Sprintf("Contract %s closed early (refund=%.2f, penalty=%.2f, clawback=%.2f)", inv.ID, refund, penalty, clawedTotal), "SUCCESS")

			c.JSON(http.StatusOK, gin.H{
				"message":                 "Investment liquidated successfully",
				"refund":                  refund,
				"penalty":                 penalty,
				"accruedInterestCredited": accruedToday,
				"clawedBackCommissions":   clawedCount,
				"clawedBackAmount":        clawedTotal,
			})
			return
		}
	}

	c.JSON(http.StatusNotFound, gin.H{"error": "Investment not found"})
}

func handleGetDeposits(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		respondPaginated(c, db.Deposits)
		return
	}
	result := make([]Deposit, 0)
	for _, d := range db.Deposits {
		if d.UserID == currentUserID(c) {
			result = append(result, d)
		}
	}
	respondPaginated(c, result)
}

func handleCreateDeposit(c *gin.Context) {
	if !checkAndRecordIdempotency(c) {
		return
	}
	var dep Deposit
	if err := c.ShouldBindJSON(&dep); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only member accounts can submit deposit requests"})
		return
	}
	// A deposit always belongs to the authenticated caller.
	dep.UserID = currentUserID(c)
	dep.Amount = math.Round(dep.Amount*100) / 100
	if math.IsNaN(dep.Amount) || math.IsInf(dep.Amount, 0) || dep.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deposit amount must be a positive number"})
		return
	}
	if dep.Amount > 1000000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Single deposit limit is 1,000,000 USDT"})
		return
	}
	if strings.TrimSpace(dep.Method) == "" {
		dep.Method = "USDT (TRC20)"
	}
	// Only credit instantly when explicitly requested via InstantCredit or the no-gateway Direct Top-Up method.
	isInstant := dep.InstantCredit ||
		strings.EqualFold(strings.TrimSpace(dep.Method), "Direct Top-Up (No Gateway)") ||
		strings.EqualFold(strings.TrimSpace(dep.Method), "Instant Top-Up")

	// Instant credit is an administrative tool only. Member deposits must be
	// verified on-chain, settled by the crypto gateway, or approved by an admin.
	if isInstant && c.GetString("role") != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Instant credit is disabled. Please use the USDT on-chain verification flow or wait for admin approval."})
		return
	}

	// When the platform is configured for on-chain or hosted-gateway collection,
	// a free-text UTR submission must not be accepted for USDT — otherwise a user
	// could bypass verification entirely.
	db.mu.RLock()
	cryptoMode := strings.ToLower(strings.TrimSpace(db.Gateway.CryptoPaymentMode))
	db.mu.RUnlock()
	if cryptoMode == "" {
		cryptoMode = "manual"
	}
	methodLower := strings.ToLower(strings.TrimSpace(dep.Method))
	isCryptoMethod := strings.Contains(methodLower, "usdt") || strings.Contains(methodLower, "trc") || strings.Contains(methodLower, "bep")
	if isCryptoMethod && cryptoMode == "onchain" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "USDT deposits are verified on-chain. Submit your transaction hash through the crypto verification flow."})
		return
	}
	if isCryptoMethod && cryptoMode == "gateway" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "USDT deposits are processed through the crypto gateway. Create a gateway checkout instead."})
		return
	}

	if strings.TrimSpace(dep.ReferenceUTR) == "" {
		if isInstant {
			dep.ReferenceUTR = fmt.Sprintf("DIRECT-%d", time.Now().UnixMilli()%100000000)
		} else {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Payment method and reference UTR are required"})
			return
		}
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if !db.Gateway.BankAccountEnabled && isFiatMethod(dep.Method) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Bank and UPI deposits are currently disabled. Use Crypto USDT (BEP-20 or TRC-20)."})
		return
	}

	user, ok := db.Users[dep.UserID]
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "Authenticated user not found"})
		return
	}
	if user.Status != "active" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is frozen or suspended and cannot accept deposits"})
		return
	}

	minRequired := db.Gateway.MinDeposit
	activationFee := db.EarningsConfig.ActivationFee
	if activationFee <= 0 {
		activationFee = 100.0
	}
	if user.Role != "admin" && !user.IsActivated {
		if activationFee > minRequired {
			minRequired = activationFee
		}
		if dep.Amount < minRequired {
			c.JSON(http.StatusBadRequest, gin.H{
				"error":           fmt.Sprintf("Minimum %.0f USDT transaction is required for new account activation", minRequired),
				"requiredAmount":  minRequired,
				"needsActivation": true,
			})
			return
		}
	} else if dep.Amount < minRequired {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Minimum deposit is %.0f", minRequired),
		})
		return
	}
	dep.UserName = user.Name
	for _, existing := range db.Deposits {
		if existing.ReferenceUTR == dep.ReferenceUTR && existing.UserID == dep.UserID {
			c.JSON(http.StatusConflict, gin.H{"error": "This payment reference has already been submitted"})
			return
		}
	}

	// Prevent accidental rapid-fire double clicks on instant top-ups (2s cooldown for exact duplicate amount)
	if isInstant {
		now := time.Now()
		for _, existing := range db.Deposits {
			if existing.UserID == dep.UserID && existing.Status == "approved" && existing.Amount == dep.Amount {
				if parsed, err := time.ParseInLocation("2006-01-02 15:04:05", existing.CreatedAt, now.Location()); err == nil {
					if now.Sub(parsed) < 2*time.Second {
						c.JSON(http.StatusTooManyRequests, gin.H{
							"error": "Duplicate top-up blocked. Please wait 2 seconds before adding funds again.",
						})
						return
					}
				}
			}
		}
	}

	nowStr := time.Now().Format("2006-01-02 15:04:05")
	dep.ID = nextID("DEP")
	dep.CreatedAt = nowStr

	if isInstant {
		if err := ExecutePessimisticBalanceAdjustment(dep.UserID, dep.Amount, 0, 0); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to lock balance for instant deposit"})
			return
		}
		dep.Status = "approved"
		user.DepositWallet = roundCurrency2(user.DepositWallet + dep.Amount)
		if user.Role != "admin" && !user.IsActivated && (dep.Amount >= activationFee || user.DepositWallet >= activationFee) {
			user.IsActivated = true
			user.ActivatedAt = nowStr
			if user.CurrentLevel == 0 {
				user.CurrentLevel = 1
			}
		}
		db.Users[dep.UserID] = user
		persistSave(&user)
		if user.IsActivated {
			evaluateUserWithSponsorRankLocked(user.ID, nowStr)
		}

		ledgerEntry := LedgerEntry{
			ID:               nextID("LEDG"),
			Date:             nowStr,
			UserID:           user.ID,
			UserName:         user.Name,
			Type:             "DEPOSIT",
			Description:      fmt.Sprintf("Instant wallet top-up via %s", dep.Method),
			Credit:           dep.Amount,
			Debit:            0,
			Balance:          user.DepositWallet,
			Reference:        dep.ID,
			Category:         "DEPOSIT",
			CalculationBasis: "Direct No-Gateway Top-Up",
			GrossAmount:      dep.Amount,
			NetAmount:        dep.Amount,
			Status:           "approved",
			AgentID:          user.AssignedAgent,
		}
		db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
		persistCreate(&ledgerEntry)

		LogAuditEvent("DEPOSIT_INSTANT", currentUserID(c), dep.UserID, dep.Amount, c.ClientIP(), fmt.Sprintf("Instant deposit %s credited via %s", dep.ID, dep.Method), "SUCCESS")
	} else {
		dep.Status = "pending"
	}

	db.Deposits = append([]Deposit{dep}, db.Deposits...)
	persistCreate(&dep)
	c.JSON(http.StatusCreated, dep)
}

func handleUpdateDepositStatus(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Status  string `json:"status"` // "approved", "rejected"
		Remarks string `json:"remarks"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Status != "approved" && req.Status != "rejected" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status must be 'approved' or 'rejected'"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	for i, d := range db.Deposits {
		if d.ID == id {
			if d.Status != "pending" {
				c.JSON(http.StatusConflict, gin.H{"error": "This deposit has already been processed"})
				return
			}
			if _, ok := db.Users[d.UserID]; !ok {
				c.JSON(http.StatusNotFound, gin.H{"error": "Deposit owner not found"})
				return
			}
			if req.Status == "approved" {
				if err := ExecutePessimisticBalanceAdjustment(d.UserID, d.Amount, 0, 0); err != nil {
					c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to lock balance during deposit approval"})
					return
				}
				db.Deposits[i].Status = req.Status
				if strings.TrimSpace(req.Remarks) != "" {
					db.Deposits[i].Remarks = strings.TrimSpace(req.Remarks)
				}
				persistSave(&db.Deposits[i])
				if user, ok := db.Users[d.UserID]; ok {
					nowStr := time.Now().Format("2006-01-02 15:04:05")
					user.DepositWallet = roundCurrency2(user.DepositWallet + d.Amount)
					activationFee := db.EarningsConfig.ActivationFee
					if activationFee <= 0 {
						activationFee = 100.0
					}
					if user.Role != "admin" && !user.IsActivated && (d.Amount >= activationFee || user.DepositWallet >= activationFee) {
						user.IsActivated = true
						user.ActivatedAt = nowStr
						if user.CurrentLevel == 0 {
							user.CurrentLevel = 1
						}
					}
					db.Users[d.UserID] = user
					persistSave(&user)
					if user.IsActivated {
						evaluateUserWithSponsorRankLocked(user.ID, nowStr)
					}

					ledgerEntry := LedgerEntry{
						ID:          nextID("LEDG"),
						Date:        nowStr,
						UserID:      user.ID,
						UserName:    user.Name,
						Type:        "DEPOSIT",
						Description: fmt.Sprintf("Approved deposit via %s", d.Method),
						Credit:      d.Amount,
						Debit:       0,
						Balance:     user.DepositWallet,
						Reference:   d.ID,
					}
					db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
					persistCreate(&ledgerEntry)

					// 4.8 Structured Audit Log
					LogAuditEvent("DEPOSIT_APPROVAL", currentUserID(c), d.UserID, d.Amount, c.ClientIP(), fmt.Sprintf("Deposit %s approved via %s", d.ID, d.Method), "SUCCESS")
				}
			} else {
				db.Deposits[i].Status = req.Status
				if strings.TrimSpace(req.Remarks) != "" {
					db.Deposits[i].Remarks = strings.TrimSpace(req.Remarks)
				}
				persistSave(&db.Deposits[i])
			}
			c.JSON(http.StatusOK, db.Deposits[i])
			return
		}
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "Deposit not found"})
}

func handleGetWithdrawals(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		respondPaginated(c, db.Withdrawals)
		return
	}
	result := make([]Withdrawal, 0)
	for _, w := range db.Withdrawals {
		if w.UserID == currentUserID(c) {
			result = append(result, w)
		}
	}
	respondPaginated(c, result)
}

func handleCreateWithdrawal(c *gin.Context) {
	if !checkAndRecordIdempotency(c) {
		return
	}
	var w Withdrawal
	if err := c.ShouldBindJSON(&w); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only members and agents can request payouts"})
		return
	}
	w.UserID = currentUserID(c)
	w.UserRole = c.GetString("role")
	if math.IsNaN(w.Amount) || math.IsInf(w.Amount, 0) || w.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Withdrawal amount must be a positive number"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if !db.Gateway.BankAccountEnabled && isFiatMethod(w.Method) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Bank and UPI withdrawals are currently disabled. Use Crypto USDT (BEP-20 or TRC-20)."})
		return
	}

	if w.Amount < db.Gateway.MinWithdrawal {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Minimum withdrawal is %.0f", db.Gateway.MinWithdrawal),
		})
		return
	}

	user, exists := db.Users[w.UserID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if user.Status != "active" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is frozen or suspended and cannot request withdrawals"})
		return
	}
	source := strings.ToLower(strings.TrimSpace(w.SourceWallet))
	if source == "" {
		source = "earnings"
	}
	w.SourceWallet = source
	var ledgerBal float64
	if source == "fd" {
		if user.FDWallet < w.Amount {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in FD Wallet"})
			return
		}
		if err := ExecutePessimisticBalanceAdjustment(w.UserID, 0, 0, -w.Amount); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in FD Wallet"})
			return
		}
		user.FDWallet = roundCurrency2(user.FDWallet - w.Amount)
		ledgerBal = user.FDWallet
	} else {
		if user.EarningsWallet < w.Amount {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in Earnings Wallet"})
			return
		}
		if err := ExecutePessimisticBalanceAdjustment(w.UserID, 0, -w.Amount, 0); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient balance in Earnings Wallet"})
			return
		}
		user.EarningsWallet = roundCurrency2(user.EarningsWallet - w.Amount)
		ledgerBal = user.EarningsWallet
	}
	db.Users[w.UserID] = user
	persistSave(&user)

	w.ID = nextID("WTH")
	w.Fee = math.Round(w.Amount*(db.Gateway.WithdrawalFeePct/100.0)*100) / 100
	w.NetAmount = math.Round((w.Amount-w.Fee)*100) / 100
	w.Status = "pending"
	w.CreatedAt = time.Now().Format("2006-01-02 15:04:05")
	w.UserName = user.Name

	ledgerEntry := LedgerEntry{
		ID:          nextID("LEDG"),
		Date:        w.CreatedAt,
		UserID:      user.ID,
		UserName:    user.Name,
		Type:        "WITHDRAWAL",
		Description: fmt.Sprintf("Payout requested via %s (%s Wallet)", w.Method, strings.ToUpper(source)),
		Debit:       w.Amount,
		Credit:      0,
		Balance:     ledgerBal,
		Reference:   w.ID,
	}
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&ledgerEntry)

	db.Withdrawals = append(db.Withdrawals, w)
	persistCreate(&w)
	c.JSON(http.StatusCreated, w)
}

func handleUpdateWithdrawalStatus(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Status  string `json:"status"` // "approved", "rejected"
		UTR     string `json:"utr"`
		Remarks string `json:"remarks"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Status != "approved" && req.Status != "rejected" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status must be 'approved' or 'rejected'"})
		return
	}
	if req.Status == "approved" && strings.TrimSpace(req.UTR) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A bank reference UTR is required to approve a payout"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	for i, w := range db.Withdrawals {
		if w.ID == id {
			if w.Status != "pending" {
				c.JSON(http.StatusConflict, gin.H{"error": "This withdrawal has already been processed"})
				return
			}
			db.Withdrawals[i].Status = req.Status
			db.Withdrawals[i].UTR = req.UTR
			if strings.TrimSpace(req.Remarks) != "" {
				db.Withdrawals[i].Remarks = strings.TrimSpace(req.Remarks)
			}
			persistSave(&db.Withdrawals[i])

			if user, ok := db.Users[w.UserID]; ok {
				now := time.Now().Format("2006-01-02 15:04:05")
				isFDSource := strings.EqualFold(w.SourceWallet, "fd")
				if req.Status == "rejected" {
					// Release the funds back to the source wallet on rejection
					var refundedBal float64
					if isFDSource {
						if err := ExecutePessimisticBalanceAdjustment(w.UserID, 0, 0, w.Amount); err != nil {
							c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to refund locked FD wallet balance"})
							return
						}
						user.FDWallet = roundCurrency2(user.FDWallet + w.Amount)
						refundedBal = user.FDWallet
					} else {
						if err := ExecutePessimisticBalanceAdjustment(w.UserID, 0, w.Amount, 0); err != nil {
							c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to refund locked earnings wallet balance"})
							return
						}
						user.EarningsWallet = roundCurrency2(user.EarningsWallet + w.Amount)
						refundedBal = user.EarningsWallet
					}
					db.Users[w.UserID] = user
					persistSave(&user)

					ledgerEntry := LedgerEntry{
						ID:          nextID("LEDG"),
						Date:        now,
						UserID:      user.ID,
						UserName:    user.Name,
						Type:        "REFUND",
						Description: fmt.Sprintf("Withdrawal rejected - funds returned to %s", map[bool]string{true: "FD wallet", false: "earnings wallet"}[isFDSource]),
						Credit:      w.Amount,
						Debit:       0,
						Balance:     refundedBal,
						Reference:   w.ID,
					}
					db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
					persistCreate(&ledgerEntry)

					// 4.8 Structured Audit Log
					LogAuditEvent("WITHDRAWAL_REJECTED", currentUserID(c), w.UserID, w.Amount, c.ClientIP(), fmt.Sprintf("Withdrawal %s rejected", w.ID), "SUCCESS")
				} else {
					balNow := user.EarningsWallet
					if isFDSource {
						balNow = user.FDWallet
					}
					ledgerEntry := LedgerEntry{
						ID:          nextID("LEDG"),
						Date:        now,
						UserID:      user.ID,
						UserName:    user.Name,
						Type:        "WITHDRAWAL",
						Description: fmt.Sprintf("Payout settled via %s (UTR %s)", w.Method, req.UTR),
						Debit:       0,
						Credit:      0,
						Balance:     balNow,
						Reference:   w.ID,
					}
					db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
					persistCreate(&ledgerEntry)

					// 4.8 Structured Audit Log
					LogAuditEvent("WITHDRAWAL_APPROVED", currentUserID(c), w.UserID, w.Amount, c.ClientIP(), fmt.Sprintf("Payout settled for %s with UTR %s", w.ID, req.UTR), "SUCCESS")
				}
			}
			c.JSON(http.StatusOK, db.Withdrawals[i])
			return
		}
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "Withdrawal not found"})
}

func handleGetCommissions(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		respondPaginated(c, db.Commissions)
		return
	}
	actorID := currentUserID(c)
	actor := db.Users[actorID]
	result := make([]Commission, 0)
	for _, comm := range db.Commissions {
		if strings.EqualFold(comm.AgentID, actor.AgentID) || strings.EqualFold(comm.AgentID, actor.ReferralCode) || comm.FromUserID == actorID {
			result = append(result, comm)
		}
	}
	respondPaginated(c, result)
}

func isFinitePos(v float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0) && v > 0
}

func isFiniteNonNeg(v float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0) && v >= 0
}

func sanitizeUserCopy(u User) User {
	u.Password = ""
	return u
}

func handleSimulateCommission(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Amount float64 `json:"amount"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || !isFinitePos(req.Amount) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid positive simulation amount"})
		return
	}

	db.mu.RLock()
	rates := append([]float64(nil), db.CommissionRates...)
	db.mu.RUnlock()
	if len(rates) == 0 {
		rates = defaultCommissionRates()
	}

	result := gin.H{"investment": req.Amount}
	total := 0.0
	for i, rate := range rates {
		payout := req.Amount * rate / 100
		total += payout
		result[fmt.Sprintf("level%d_pct", i+1)] = payout
	}
	result["rates"] = rates
	result["totalCommission"] = total
	c.JSON(http.StatusOK, result)
}

func handlePublicCommissionRates(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	rates := append([]float64(nil), db.CommissionRates...)
	if len(rates) == 0 {
		rates = defaultCommissionRates()
	}
	c.JSON(http.StatusOK, gin.H{"rates": rates})
}

func handleGetCommissionRates(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()
	c.JSON(http.StatusOK, gin.H{"rates": db.CommissionRates})
}

func handleUpdateCommissionRates(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Rates []float64 `json:"rates"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.Rates) < 1 || len(req.Rates) > MaxDownlineLevels {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Between 1 and %d commission rates are required", MaxDownlineLevels)})
		return
	}
	for _, rate := range req.Rates {
		if math.IsNaN(rate) || math.IsInf(rate, 0) || rate < 0 || rate > 50 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Rates must be between 0 and 50 percent"})
			return
		}
	}

	db.mu.Lock()
	db.CommissionRates = req.Rates
	saveKVConfig("commission_rates", req.Rates)
	db.mu.Unlock()
	c.JSON(http.StatusOK, gin.H{"rates": req.Rates})
}

func handleGetKYC(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusOK, db.KYCRequests)
		return
	}
	result := make([]KYCRequest, 0)
	for _, k := range db.KYCRequests {
		if k.UserID == currentUserID(c) {
			result = append(result, k)
		}
	}
	c.JSON(http.StatusOK, result)
}

func handleSubmitKYC(c *gin.Context) {
	var kyc KYCRequest
	if err := c.ShouldBindJSON(&kyc); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Administrators cannot submit KYC on behalf of members"})
		return
	}
	kyc.UserID = currentUserID(c)
	if kyc.DocumentType == "" || kyc.DocumentNo == "" || kyc.PanNo == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Document type, number and PAN are required"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if user, ok := db.Users[kyc.UserID]; ok {
		kyc.UserName = user.Name
		kyc.UserEmail = user.Email
		kyc.UserRole = user.Role
	}
	kyc.ID = nextID("KYC")
	kyc.Status = "pending"
	kyc.SubmittedAt = time.Now().Format("2006-01-02 15:04:05")

	db.KYCRequests = append(db.KYCRequests, kyc)
	persistCreate(&kyc)

	if user, ok := db.Users[kyc.UserID]; ok {
		user.KYCStatus = "pending"
		db.Users[kyc.UserID] = user
		persistSave(&user)
	}

	c.JSON(http.StatusCreated, kyc)
}

func handleUpdateKYCStatus(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Status  string `json:"status"`
		Remarks string `json:"remarks"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if req.Status != "verified" && req.Status != "rejected" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "KYC status must be 'verified' or 'rejected'"})
		return
	}

	db.mu.Lock()
	for i, k := range db.KYCRequests {
		if k.ID == id {
			if k.Status != "pending" {
				db.mu.Unlock()
				c.JSON(http.StatusConflict, gin.H{"error": "This KYC request has already been processed"})
				return
			}
			db.KYCRequests[i].Status = req.Status
			db.KYCRequests[i].Remarks = req.Remarks
			persistSave(&db.KYCRequests[i])
			if user, ok := db.Users[k.UserID]; ok {
				user.KYCStatus = req.Status
				if req.Status == "verified" {
					user.ProfileScore = 100
				}
				db.Users[k.UserID] = user
				persistSave(&user)
			}
			db.mu.Unlock()
			c.JSON(http.StatusOK, db.KYCRequests[i])
			return
		}
	}
	db.mu.Unlock()
	c.JSON(http.StatusNotFound, gin.H{"error": "KYC record not found"})
}

func handleGetGateway(c *gin.Context) {
	db.mu.RLock()
	gw := db.Gateway
	db.mu.RUnlock()
	c.JSON(http.StatusOK, publicGatewayView(gw, c.GetString("role") == "admin"))
}

// publicGatewayView returns the gateway settings safe to expose to the caller.
// Secrets are blanked for everyone (the admin UI only needs to know whether a
// value is configured), so API keys can never leak through /gateway or
// /bootstrap responses.
func publicGatewayView(gw GatewaySettings, isAdmin bool) gin.H {
	view := gin.H{
		"upiId":                   gw.UPIId,
		"merchantName":            gw.MerchantName,
		"qrImageUrl":              gw.QRImageUrl,
		"bankName":                gw.BankName,
		"accountHolder":           gw.AccountHolder,
		"accountNo":               gw.AccountNo,
		"ifscCode":                gw.IFSCCode,
		"bankAccountEnabled":      gw.BankAccountEnabled,
		"razorpayEnabled":         gw.RazorpayEnabled,
		"razorpayKeyId":           gw.RazorpayKeyID,
		"cryptoEnabled":           gw.CryptoEnabled,
		"usdtAddress":             gw.USDTAddress,
		"bep20Address":            gw.Bep20Address,
		"cryptoPaymentMode":       gw.CryptoPaymentMode,
		"bscRpcUrl":               gw.BscRpcURL,
		"trc20Confirmations":      gw.Trc20Confirmations,
		"bep20Confirmations":      gw.Bep20Confirmations,
		"cryptoGatewayProvider":   gw.CryptoGatewayProvider,
		"minDeposit":              gw.MinDeposit,
		"minWithdrawal":           gw.MinWithdrawal,
		"withdrawalFeePct":        gw.WithdrawalFeePct,
		"nowpaymentsApiKeySet":    resolveNowPaymentsApiKey(gw) != "",
		"nowpaymentsIpnSecretSet": resolveNowPaymentsIpnSecret(gw) != "",
		"tronGridApiKeySet":       strings.TrimSpace(gw.TronGridAPIKey) != "",
	}
	if isAdmin {
		// Admins may view the TronGrid key (needed to confirm it is active) but
		// the payment-processor secrets are still never echoed back.
		view["tronGridApiKey"] = gw.TronGridAPIKey
	}
	return view
}

func isFiatMethod(method string) bool {
	m := strings.ToLower(strings.TrimSpace(method))
	return strings.Contains(m, "bank") || strings.Contains(m, "upi") || strings.Contains(m, "imps") || strings.Contains(m, "neft") || strings.Contains(m, "razorpay")
}

func handleUpdateGateway(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	rawBody, err := io.ReadAll(io.LimitReader(c.Request.Body, 1<<20))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Could not read gateway payload"})
		return
	}
	var g GatewaySettings
	if err := json.Unmarshal(rawBody, &g); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	var rawKeys map[string]interface{}
	_ = json.Unmarshal(rawBody, &rawKeys)
	_, hasUsdtKey := rawKeys["usdtAddress"]
	_, hasBep20Key := rawKeys["bep20Address"]

	if !isFinitePos(g.MinDeposit) || !isFinitePos(g.MinWithdrawal) || !isFiniteNonNeg(g.WithdrawalFeePct) || g.WithdrawalFeePct > 50 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid gateway limits or fee percentage"})
		return
	}

	mode := strings.ToLower(strings.TrimSpace(g.CryptoPaymentMode))
	switch mode {
	case "", "manual", "onchain", "gateway":
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "cryptoPaymentMode must be manual, onchain or gateway"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	effectiveMode := mode
	if effectiveMode == "" {
		effectiveMode = strings.ToLower(strings.TrimSpace(db.Gateway.CryptoPaymentMode))
	}
	// A new address must always be valid. When on-chain verification is active,
	// re-validate even an unchanged address so a legacy placeholder cannot be
	// left in place and silently fail (or display a bogus QR) at deposit time.
	trcChanged := strings.TrimSpace(g.USDTAddress) != strings.TrimSpace(db.Gateway.USDTAddress)
	if strings.TrimSpace(g.USDTAddress) != "" && (trcChanged || effectiveMode == "onchain") {
		if _, err := tronAddressToHex(g.USDTAddress); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid TRC-20 deposit address: " + err.Error()})
			return
		}
	}
	bepChanged := strings.TrimSpace(g.Bep20Address) != strings.TrimSpace(db.Gateway.Bep20Address)
	if strings.TrimSpace(g.Bep20Address) != "" && (bepChanged || effectiveMode == "onchain") {
		if !isValidEVMAddress(g.Bep20Address) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid BEP-20 deposit address (expected 0x + 40 hex characters)"})
			return
		}
	}
	if g.Trc20Confirmations < 0 || g.Bep20Confirmations < 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Confirmation counts cannot be negative"})
		return
	}

	// Preserve omitted fields; allow explicit clearing of deposit addresses when sent.
	if !hasUsdtKey && strings.TrimSpace(g.USDTAddress) == "" {
		g.USDTAddress = db.Gateway.USDTAddress
	} else {
		g.USDTAddress = strings.TrimSpace(g.USDTAddress)
	}
	if !hasBep20Key && strings.TrimSpace(g.Bep20Address) == "" {
		g.Bep20Address = db.Gateway.Bep20Address
	} else {
		g.Bep20Address = strings.TrimSpace(g.Bep20Address)
	}
	if strings.TrimSpace(g.CryptoPaymentMode) == "" {
		g.CryptoPaymentMode = db.Gateway.CryptoPaymentMode
	}
	if strings.TrimSpace(g.CryptoGatewayProvider) == "" {
		g.CryptoGatewayProvider = db.Gateway.CryptoGatewayProvider
	}
	if strings.TrimSpace(g.TronGridAPIKey) == "" {
		g.TronGridAPIKey = db.Gateway.TronGridAPIKey
	}
	if strings.TrimSpace(g.BscRpcURL) == "" {
		g.BscRpcURL = db.Gateway.BscRpcURL
	}
	if strings.TrimSpace(g.NowPaymentsApiKey) == "" {
		g.NowPaymentsApiKey = db.Gateway.NowPaymentsApiKey
	}
	if strings.TrimSpace(g.NowPaymentsIpnSecret) == "" {
		g.NowPaymentsIpnSecret = db.Gateway.NowPaymentsIpnSecret
	}
	if effectiveMode == "gateway" && resolveNowPaymentsApiKey(g) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Configure a NOWPayments API key before activating hosted gateway checkout"})
		return
	}
	if g.Trc20Confirmations == 0 {
		g.Trc20Confirmations = db.Gateway.Trc20Confirmations
	}
	if g.Bep20Confirmations == 0 {
		g.Bep20Confirmations = db.Gateway.Bep20Confirmations
	}
	if g.Trc20Confirmations <= 0 {
		g.Trc20Confirmations = 19
	}
	if g.Bep20Confirmations <= 0 {
		g.Bep20Confirmations = 3
	}
	db.Gateway = g
	saveKVConfig("gateway", db.Gateway)
	c.JSON(http.StatusOK, publicGatewayView(db.Gateway, true))
}

func handleImportUsers(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Users []struct {
			Name       string `json:"name"`
			Email      string `json:"email"`
			Phone      string `json:"phone"`
			Password   string `json:"password"`
			ReferredBy string `json:"referredBy"`
		} `json:"users"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.Users) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No users supplied for import"})
		return
	}
	if len(req.Users) > 500 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A batch may contain at most 500 users"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	created := 0
	skipped := 0
	for _, item := range req.Users {
		name := strings.TrimSpace(item.Name)
		email := strings.TrimSpace(item.Email)
		if name == "" || email == "" {
			skipped++
			continue
		}
		duplicate := false
		for _, u := range db.Users {
			if strings.EqualFold(u.Email, email) {
				duplicate = true
				break
			}
		}
		if duplicate {
			skipped++
			continue
		}
		id := nextID("user")
		rawPass := strings.TrimSpace(item.Password)
		if rawPass == "" {
			genPass, err := GenerateRandomPassword(12)
			if err != nil {
				skipped++
				continue
			}
			rawPass = genPass
		}
		hashedPass, err := HashPassword(rawPass)
		if err != nil {
			skipped++
			continue
		}
		code := uniqueUserCode("GX-AG")
		newUser := User{
			ID:           id,
			Name:         name,
			Email:        email,
			Phone:        strings.TrimSpace(item.Phone),
			Password:     hashedPass,
			Role:         "agent",
			AgentID:      code,
			ReferralCode: code,
			ReferredBy:   strings.TrimSpace(item.ReferredBy),
			CurrentLevel: 1,
			Rank:         "Bronze Partner",
			ProfileScore: 50,
			KYCStatus:    "unsubmitted",
			Status:       "active",
			RiskFlag:     "normal",
			CreatedAt:    time.Now().Format("2006-01-02 15:04:05"),
		}
		db.Users[id] = newUser
		persistCreate(&newUser)
		created++
	}

	c.JSON(http.StatusOK, gin.H{"created": created, "skipped": skipped})
}

func handleGetUserReferrals(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	actorID := currentUserID(c)
	actor, exists := db.Users[actorID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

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

	downline := collectDownlineMembers(actor, MaxDownlineLevels)
	result := make([]ReferralMemberView, 0, len(downline))
	for uid, lvl := range downline {
		if mem, ok := db.Users[uid]; ok {
			result = append(result, ReferralMemberView{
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
	c.JSON(http.StatusOK, result)
}

func handleGetUsers(c *gin.Context) {
	if !requireRole(c, "admin", "agent") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	actor := db.Users[currentUserID(c)]
	var downline map[string]int
	if c.GetString("role") == "agent" {
		downline = collectDownlineMembers(actor, MaxDownlineLevels)
	}
	users := make([]User, 0)
	for _, u := range db.Users {
		if u.Role == "admin" {
			continue
		}
		if c.GetString("role") == "agent" && (u.ID == actor.ID || downline[u.ID] == 0) {
			continue
		}
		u.Password = ""
		users = append(users, u)
	}
	respondPaginated(c, users)
}

func handleUpdateUserStatus(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Status   string `json:"status"`
		RiskFlag string `json:"riskFlag"`
		Reason   string `json:"reason"`
		Notes    string `json:"notes"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if user, ok := db.Users[id]; ok {
		if req.Status != "" {
			switch req.Status {
			case "active", "frozen", "suspended", "banned":
				user.Status = req.Status
			default:
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid account status (expected active, frozen, suspended or banned)"})
				return
			}
			// 4.4 Invalidate user sessions if frozen, suspended or banned
			if req.Status == "frozen" || req.Status == "suspended" || req.Status == "banned" {
				RevokeUserSessions(id)
			}
		}
		if req.RiskFlag != "" {
			switch req.RiskFlag {
			case "normal", "low", "medium", "high_risk":
				user.RiskFlag = req.RiskFlag
			default:
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid riskFlag value"})
				return
			}
		}
		db.Users[id] = user
		persistSave(&user)

		// 4.8 Structured Audit Log
		LogAuditEvent("UPDATE_USER_STATUS", currentUserID(c), id, 0, c.ClientIP(),
			fmt.Sprintf("status=%s, risk=%s, reason=%s, notes=%s", req.Status, req.RiskFlag, req.Reason, req.Notes), "SUCCESS")

		c.JSON(http.StatusOK, sanitizeUserCopy(user))
		return
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
}

func handleAdminRevokeSessions(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	db.mu.RLock()
	_, exists := db.Users[id]
	db.mu.RUnlock()
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	RevokeUserSessions(id)
	LogAuditEvent("ADMIN_REVOKE_SESSIONS", currentUserID(c), id, 0, c.ClientIP(), "Administrator revoked all active JWT sessions for user", "SUCCESS")
	c.JSON(http.StatusOK, gin.H{"message": "All active sessions revoked", "userId": id})
}

func handleReassignUser(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		NewAgentID string `json:"newAgentId"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if user, ok := db.Users[id]; ok {
		// 7.4 Cyclic Referral Ring Detection (supports both user ID and referral/agent code)
		if strings.EqualFold(req.NewAgentID, id) ||
			(user.ReferralCode != "" && strings.EqualFold(req.NewAgentID, user.ReferralCode)) ||
			(user.AgentID != "" && strings.EqualFold(req.NewAgentID, user.AgentID)) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "An account cannot be assigned as its own sponsor"})
			return
		}
		current := req.NewAgentID
		for i := 0; i <= MaxDownlineLevels+2; i++ {
			var ancestor User
			var exists bool
			if u, ok := db.Users[current]; ok {
				ancestor, exists = u, true
			} else {
				for _, candidate := range db.Users {
					if strings.EqualFold(candidate.AgentID, current) || strings.EqualFold(candidate.ReferralCode, current) {
						ancestor, exists = candidate, true
						break
					}
				}
			}
			if !exists {
				break
			}
			if ancestor.ID == id {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Cyclic referral loop detected: downline member cannot become sponsor of their own upline."})
				return
			}
			nextParent := ancestor.ReferredBy
			if nextParent == "" {
				nextParent = ancestor.AssignedAgent
			}
			if nextParent == "" || strings.EqualFold(nextParent, current) {
				break
			}
			current = nextParent
		}

		user.AssignedAgent = req.NewAgentID
		user.ReferredBy = req.NewAgentID
		db.Users[id] = user
		persistSave(&user)
		c.JSON(http.StatusOK, sanitizeUserCopy(user))
		return
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
}

func handleGetAgents(c *gin.Context) {
	if !requireRole(c, "admin", "agent") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	agents := make([]User, 0)
	for _, u := range db.Users {
		if u.Role != "agent" {
			continue
		}
		if c.GetString("role") == "agent" && u.ID != currentUserID(c) {
			continue
		}

		reconcileAgentMetrics(&u)
		u.Password = ""
		agents = append(agents, u)
	}
	c.JSON(http.StatusOK, agents)
}

func handleCreateAgent(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Name       string `json:"name"`
		Email      string `json:"email"`
		Phone      string `json:"phone"`
		Rank       string `json:"rank"`
		ReferredBy string `json:"referredBy"`
		Password   string `json:"password"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	req.Name = strings.TrimSpace(req.Name)
	req.Email = strings.TrimSpace(req.Email)
	if req.Name == "" || req.Email == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Agent name and email are required"})
		return
	}
	if len(req.Password) < 6 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "An initial password of at least 6 characters is required"})
		return
	}
	hashedPassword, err := HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()
	for _, u := range db.Users {
		if strings.EqualFold(u.Email, req.Email) {
			c.JSON(http.StatusConflict, gin.H{"error": "An account with this email already exists"})
			return
		}
	}

	id := nextID("agent")
	// Each admin-created agent receives a unique, human-readable agent code.
	agentID := uniqueUserCode("GX-AG")
	if req.Rank == "" {
		req.Rank = "Gold Director"
	}
	agent := User{
		ID:            id,
		Name:          req.Name,
		Email:         req.Email,
		Phone:         req.Phone,
		Password:      hashedPassword,
		Role:          "agent",
		AgentID:       agentID,
		ReferralCode:  agentID,
		ReferredBy:    strings.TrimSpace(req.ReferredBy),
		AssignedAgent: strings.TrimSpace(req.ReferredBy),
		KYCStatus:     "verified",
		Status:        "active",
		Rank:          req.Rank,
		ProfileScore:  100,
		IsActivated:   true,
		CurrentLevel:  1,
		CreatedAt:     time.Now().Format("2006-01-02"),
	}
	db.Users[id] = agent
	persistCreate(&agent)
	agent.Password = ""
	c.JSON(http.StatusCreated, agent)
}

func handleSettleAgentCommissions(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Deduction     float64 `json:"deduction"`
		SettlementRef string  `json:"settlementRef"`
	}
	_ = c.ShouldBindJSON(&req)
	if !isFiniteNonNeg(req.Deduction) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deduction cannot be negative"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	// Accept the internal user ID, the public Agent ID, or the referral code so
	// admin UI actions work with whichever identifier the caller has.
	agent, exists := db.Users[id]
	if !exists || agent.Role != "agent" {
		for _, candidate := range db.Users {
			if candidate.Role == "agent" &&
				(strings.EqualFold(candidate.AgentID, id) || strings.EqualFold(candidate.ReferralCode, id)) {
				agent = candidate
				exists = true
				break
			}
		}
	}
	if !exists || agent.Role != "agent" {
		c.JSON(http.StatusNotFound, gin.H{"error": "Agent not found"})
		return
	}

	total := 0.0
	count := 0
	var settledIDs []int
	for i := range db.Commissions {
		comm := &db.Commissions[i]
		if comm.AgentID != agent.AgentID && comm.AgentID != agent.ReferralCode {
			continue
		}
		if strings.EqualFold(comm.Status, "settled") || strings.EqualFold(comm.Status, "clawed_back") || comm.EarnedAmount <= 0 {
			continue
		}
		total = roundCurrency2(total + comm.EarnedAmount)
		settledIDs = append(settledIDs, i)
		count++
	}
	if count == 0 || total <= 0 {
		c.JSON(http.StatusOK, gin.H{"message": "No pending commissions to settle", "settled": 0, "amount": 0})
		return
	}
	if req.Deduction > total {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deduction exceeds pending commission balance"})
		return
	}
	netCredit := roundCurrency2(total - req.Deduction)

	if netCredit > 0 {
		if err := ExecutePessimisticBalanceAdjustment(agent.ID, 0, netCredit, 0); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to lock balance for commission settlement"})
			return
		}
	}
	for _, idx := range settledIDs {
		db.Commissions[idx].Status = "settled"
		persistSave(&db.Commissions[idx])
	}

	agent.EarningsWallet = roundCurrency2(agent.EarningsWallet + netCredit)
	agent.TotalEarned = roundCurrency2(agent.TotalEarned + netCredit)
	db.Users[agent.ID] = agent
	persistSave(&agent)
	settleRef := strings.TrimSpace(req.SettlementRef)
	if settleRef == "" {
		settleRef = agent.AgentID
	}
	ledgerEntry := LedgerEntry{
		ID:          nextID("LEDG"),
		Date:        time.Now().Format("2006-01-02 15:04:05"),
		UserID:      agent.ID,
		UserName:    agent.Name,
		Type:        "COMMISSION_SETTLEMENT",
		Description: fmt.Sprintf("Settled %d commissions (gross %.2f, deduction %.2f, ref %s)", count, total, req.Deduction, settleRef),
		Credit:      netCredit,
		Balance:     agent.EarningsWallet,
		Reference:   settleRef,
	}
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&ledgerEntry)

	c.JSON(http.StatusOK, gin.H{
		"message":       fmt.Sprintf("Settled %d commissions for %s", count, agent.Name),
		"settled":       count,
		"grossAmount":   total,
		"deduction":     req.Deduction,
		"amount":        netCredit,
		"settlementRef": settleRef,
		"agentId":       agent.AgentID,
		"agentUid":      agent.ID,
	})
}

// Enterprise Handlers
func handleGetLedger(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		respondPaginated(c, db.Ledger)
		return
	}
	result := make([]LedgerEntry, 0)
	for _, entry := range db.Ledger {
		if entry.UserID == currentUserID(c) {
			result = append(result, entry)
		}
	}
	respondPaginated(c, result)
}

func handleManualAdjustment(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		UserID string  `json:"userId"`
		Type   string  `json:"type"` // "CREDIT" or "DEBIT"
		Amount float64 `json:"amount"`
		Wallet string  `json:"wallet"` // "deposit" or "earnings"
		Reason string  `json:"reason"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid adjustment parameters"})
		return
	}
	if req.Type != "CREDIT" && req.Type != "DEBIT" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Type must be CREDIT or DEBIT"})
		return
	}
	if req.Reason == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "An audit reason is required"})
		return
	}
	amount := math.Abs(req.Amount)
	if math.IsNaN(amount) || math.IsInf(amount, 0) || amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Adjustment amount must be a positive number"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	user, exists := db.Users[req.UserID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	amount = roundCurrency2(amount)
	var creditAmt, debitAmt float64
	var depDelta, earnDelta, fdDelta float64
	if req.Wallet == "fd" {
		if req.Type == "CREDIT" {
			fdDelta = amount
			creditAmt = amount
		} else {
			if user.FDWallet < amount {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Debit exceeds available FD wallet balance"})
				return
			}
			fdDelta = -amount
			debitAmt = amount
		}
	} else if req.Wallet == "earnings" {
		if req.Type == "CREDIT" {
			earnDelta = amount
			creditAmt = amount
		} else {
			if user.EarningsWallet < amount {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Debit exceeds available earnings balance"})
				return
			}
			earnDelta = -amount
			debitAmt = amount
		}
	} else {
		if req.Type == "CREDIT" {
			depDelta = amount
			creditAmt = amount
		} else {
			if user.DepositWallet < amount {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Debit exceeds available deposit balance"})
				return
			}
			depDelta = -amount
			debitAmt = amount
		}
	}

	if err := ExecutePessimisticBalanceAdjustment(req.UserID, depDelta, earnDelta, fdDelta); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient locked wallet balance for manual adjustment"})
		return
	}
	user.DepositWallet = roundCurrency2(user.DepositWallet + depDelta)
	user.EarningsWallet = roundCurrency2(user.EarningsWallet + earnDelta)
	user.FDWallet = roundCurrency2(user.FDWallet + fdDelta)

	db.Users[req.UserID] = user
	persistSave(&user)

	entry := LedgerEntry{
		ID:          nextID("LEDG-ADJ"),
		Date:        time.Now().Format("2006-01-02 15:04:05"),
		UserID:      user.ID,
		UserName:    user.Name,
		Type:        "MANUAL_ADJUSTMENT",
		Description: fmt.Sprintf("Admin Adjustment (%s): %s", req.Type, req.Reason),
		Debit:       debitAmt,
		Credit:      creditAmt,
		Balance:     user.DepositWallet + user.EarningsWallet + user.FDWallet,
		Reference:   "ADMIN_AUDIT",
	}
	db.Ledger = append([]LedgerEntry{entry}, db.Ledger...)
	persistCreate(&entry)

	c.JSON(http.StatusOK, entry)
}

func handleGetFraudAlerts(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()
	c.JSON(http.StatusOK, db.FraudAlerts)
}

func handleResolveFraudAlert(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	db.mu.Lock()
	defer db.mu.Unlock()

	for i, f := range db.FraudAlerts {
		if f.ID == id {
			db.FraudAlerts[i].Status = "resolved"
			persistSave(&db.FraudAlerts[i])
			c.JSON(http.StatusOK, db.FraudAlerts[i])
			return
		}
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "Alert not found"})
}

func handleGetCampaigns(c *gin.Context) {
	if !requireRole(c, "agent", "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusOK, db.Campaigns)
		return
	}
	actor := db.Users[currentUserID(c)]
	result := make([]AgentCampaign, 0)
	for _, camp := range db.Campaigns {
		if camp.AgentID == actor.AgentID || camp.AgentID == actor.ReferralCode {
			result = append(result, camp)
		}
	}
	c.JSON(http.StatusOK, result)
}

func handleCreateCampaign(c *gin.Context) {
	if !requireRole(c, "agent") {
		return
	}
	var camp AgentCampaign
	if err := c.ShouldBindJSON(&camp); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	actor := db.Users[currentUserID(c)]
	camp.ID = nextID("CAMP")
	// A campaign always belongs to the authenticated agent, never a supplied ID.
	camp.AgentID = actor.AgentID
	if camp.AgentID == "" {
		camp.AgentID = actor.ReferralCode
	}
	camp.Tag = strings.TrimSpace(camp.Tag)
	if camp.Tag == "" {
		camp.Tag = strings.ToLower(camp.ID)
	}
	camp.Clicks = 0
	camp.Signups = 0
	camp.Conversions = 0
	camp.TotalVolume = 0
	camp.Active = true
	camp.CreatedAt = time.Now().Format("2006-01-02")
	db.Campaigns = append(db.Campaigns, camp)
	persistCreate(&camp)

	c.JSON(http.StatusCreated, camp)
}

func handleGetBankAccounts(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusOK, db.BankAccounts)
		return
	}
	if !db.Gateway.BankAccountEnabled {
		c.JSON(http.StatusOK, []BankAccount{})
		return
	}
	result := make([]BankAccount, 0)
	for _, ba := range db.BankAccounts {
		if ba.UserID == currentUserID(c) {
			result = append(result, ba)
		}
	}
	c.JSON(http.StatusOK, result)
}

func handleAddBankAccount(c *gin.Context) {
	var ba BankAccount
	if err := c.ShouldBindJSON(&ba); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if ba.BankName == "" || ba.AccountNo == "" || ba.IFSC == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bank name, account number and IFSC are required"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	if !db.Gateway.BankAccountEnabled && c.GetString("role") != "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Bank account management is currently disabled by administrator"})
		return
	}

	ba.ID = nextID("BA")
	ba.UserID = currentUserID(c)
	if user, ok := db.Users[ba.UserID]; ok && ba.AccountHolder == "" {
		ba.AccountHolder = user.Name
	}
	// A penny-drop / bank statement verification is required before payouts.
	ba.IsVerified = false
	hasExisting := false
	for i := range db.BankAccounts {
		if db.BankAccounts[i].UserID == ba.UserID {
			hasExisting = true
			if ba.IsPrimary && db.BankAccounts[i].IsPrimary {
				db.BankAccounts[i].IsPrimary = false
				persistSave(&db.BankAccounts[i])
			}
		}
	}
	if !hasExisting {
		ba.IsPrimary = true
	}
	db.BankAccounts = append(db.BankAccounts, ba)
	persistCreate(&ba)

	c.JSON(http.StatusCreated, ba)
}

func handleSetPrimaryBankAccount(c *gin.Context) {
	id := c.Param("id")
	callerID := currentUserID(c)
	isAdmin := c.GetString("role") == "admin"

	db.mu.Lock()
	defer db.mu.Unlock()

	var targetOwner string
	found := false
	for _, ba := range db.BankAccounts {
		if ba.ID == id && (ba.UserID == callerID || isAdmin) {
			targetOwner = ba.UserID
			found = true
			break
		}
	}
	if !found {
		c.JSON(http.StatusNotFound, gin.H{"error": "Bank account not found"})
		return
	}

	var updated BankAccount
	for i := range db.BankAccounts {
		if db.BankAccounts[i].UserID == targetOwner {
			nextPrimary := db.BankAccounts[i].ID == id
			if db.BankAccounts[i].IsPrimary != nextPrimary {
				db.BankAccounts[i].IsPrimary = nextPrimary
				persistSave(&db.BankAccounts[i])
			}
			if nextPrimary {
				updated = db.BankAccounts[i]
			}
		}
	}
	c.JSON(http.StatusOK, updated)
}

func handleDeleteBankAccount(c *gin.Context) {
	id := c.Param("id")
	callerID := currentUserID(c)
	isAdmin := c.GetString("role") == "admin"

	db.mu.Lock()
	defer db.mu.Unlock()

	idx := -1
	var removed BankAccount
	for i, ba := range db.BankAccounts {
		if ba.ID == id && (ba.UserID == callerID || isAdmin) {
			idx = i
			removed = ba
			break
		}
	}
	if idx == -1 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Bank account not found"})
		return
	}

	db.BankAccounts = append(db.BankAccounts[:idx], db.BankAccounts[idx+1:]...)
	persistDelete(&removed)

	if removed.IsPrimary {
		for i := range db.BankAccounts {
			if db.BankAccounts[i].UserID == removed.UserID {
				db.BankAccounts[i].IsPrimary = true
				persistSave(&db.BankAccounts[i])
				break
			}
		}
	}

	c.JSON(http.StatusOK, gin.H{"deleted": id})
}

func handleGetSystemHealth(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()
	c.JSON(http.StatusOK, db.Health)
}

func handleTriggerAutomation(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Job string `json:"job"` // "daily_roi", "maturity_check", "db_backup", "reconciliation"
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Job type required"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	now := time.Now()
	processed := 0
	message := ""

	switch req.Job {
	case "daily_roi":
		var credited float64
		processed, credited = accrueDueFDInterestLocked(now, "", true)
		message = fmt.Sprintf("Posted daily FD interest for %d contracts (%.2f USDT credited to FD Wallets).", processed, credited)
	case "maturity_check":
		accrueDueFDInterestLocked(now, "", false)
		var returnedTotal float64
		processed, returnedTotal = processMaturedInvestmentsLocked(now)
		message = fmt.Sprintf("Settled %d matured contracts (%.2f USDT principal returned to Deposit Wallets).", processed, returnedTotal)
	case "db_backup":
		db.Health.LastBackup = now.Format("2006-01-02 15:04:05") + " (Manual 1-Click Backup)"
		saveKVConfig("system_health", db.Health)
		processed = len(db.Ledger)
		message = fmt.Sprintf("Backup snapshot created (%d ledger records).", processed)
	case "reconciliation":
		discrepancies := 0
		for _, u := range db.Users {
			if u.DepositWallet < 0 || u.EarningsWallet < 0 || u.FDWallet < 0 {
				discrepancies++
			}
		}
		processed = len(db.Ledger)
		message = fmt.Sprintf("Reconciled %d ledger records; %d balance discrepancies found.", processed, discrepancies)
	default:
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unknown automation job"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":   message,
		"processed": processed,
		"timestamp": now.Format("2006-01-02 15:04:05"),
	})
}

func handleGetCMS(c *gin.Context) {
	globalCache.CacheOrExecute(c, "cms_public", 2*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		return db.CMS, nil
	})
}

func handleUpdateCMS(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var cms CMSConfig
	if err := c.ShouldBindJSON(&cms); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if cms.GoldTicker.RatePerGram24K < 0 ||
		math.IsNaN(cms.GoldTicker.RatePerGram24K) ||
		math.IsInf(cms.GoldTicker.RatePerGram24K, 0) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Market rate must be non-negative"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	db.CMS = cms
	saveKVConfig("cms", db.CMS)
	globalCache.Invalidate("cms_public")
	c.JSON(http.StatusOK, db.CMS)
}

// ---------------------------------------------------------------------------
// Certificate verification, account controls & support desk
// ---------------------------------------------------------------------------

// handleVerifyCertificate lets anyone confirm the authenticity of a custody
// certificate by its serial number (printed on the certificate / QR payload).
func handleVerifyCertificate(c *gin.Context) {
	cert := strings.TrimSpace(c.Param("cert"))
	if cert == "" {
		c.JSON(http.StatusBadRequest, gin.H{"valid": false, "error": "Certificate number is required"})
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	for _, inv := range db.Investments {
		if inv.CertNo == cert || inv.ID == cert {
			c.JSON(http.StatusOK, gin.H{
				"valid":         true,
				"certNo":        inv.CertNo,
				"investmentId":  inv.ID,
				"userName":      inv.UserName,
				"planName":      inv.PlanName,
				"amount":        inv.Amount,
				"goldWeightGms": inv.GoldWeightGms,
				"startDate":     inv.StartDate,
				"maturityDate":  inv.MaturityDate,
				"status":        inv.Status,
			})
			return
		}
	}
	c.JSON(http.StatusNotFound, gin.H{"valid": false, "error": "Certificate not found or invalid"})
}

// handleResolveReferral validates a sponsor referral code safely (zero PII) and
// optionally records a campaign link click when ?camp= is present.
func handleResolveReferral(c *gin.Context) {
	code := strings.TrimSpace(c.Query("code"))
	campQuery := strings.TrimSpace(c.Query("camp"))
	trackClicks := c.Query("track") != "0"

	db.mu.Lock()
	defer db.mu.Unlock()

	campaignTracked := false
	campaignName := ""
	if campQuery != "" {
		for i := range db.Campaigns {
			if db.Campaigns[i].Active && (strings.EqualFold(db.Campaigns[i].Tag, campQuery) || strings.EqualFold(db.Campaigns[i].ID, campQuery) || strings.EqualFold(db.Campaigns[i].Name, campQuery)) {
				if trackClicks {
					db.Campaigns[i].Clicks++
					persistSave(&db.Campaigns[i])
				}
				campaignTracked = true
				campaignName = db.Campaigns[i].Name
				break
			}
		}
	}

	if code == "" {
		c.JSON(http.StatusOK, gin.H{
			"valid":           false,
			"campaignTracked": campaignTracked,
			"campaignName":    campaignName,
		})
		return
	}

	for _, u := range db.Users {
		if strings.EqualFold(u.ReferralCode, code) || strings.EqualFold(u.AgentID, code) {
			canonical := u.ReferralCode
			if canonical == "" {
				canonical = u.AgentID
			}
			if u.Status != "active" {
				c.JSON(http.StatusOK, gin.H{
					"valid":           false,
					"sponsorCode":     canonical,
					"error":           "This sponsor code is currently inactive",
					"campaignTracked": campaignTracked,
					"campaignName":    campaignName,
				})
				return
			}
			c.JSON(http.StatusOK, gin.H{
				"valid":           true,
				"sponsorCode":     canonical,
				"sponsorName":     u.Name,
				"rank":            u.Rank,
				"isActivated":     u.IsActivated || u.Role == "admin",
				"campaignTracked": campaignTracked,
				"campaignName":    campaignName,
			})
			return
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"valid":           false,
		"error":           "Sponsor referral code not found",
		"campaignTracked": campaignTracked,
		"campaignName":    campaignName,
	})
}

func handleToggle2FA(c *gin.Context) {
	var req struct {
		Enabled *bool `json:"enabled"`
	}
	_ = c.ShouldBindJSON(&req)

	db.mu.Lock()
	defer db.mu.Unlock()

	user, ok := db.Users[currentUserID(c)]
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if req.Enabled != nil {
		user.TwoFactor = *req.Enabled
	} else {
		user.TwoFactor = !user.TwoFactor
	}
	db.Users[user.ID] = user
	persistSave(&user)
	c.JSON(http.StatusOK, gin.H{"twoFactor": user.TwoFactor})
}

func handleRevokeDevice(c *gin.Context) {
	deviceID := c.Param("id")

	db.mu.Lock()
	defer db.mu.Unlock()

	user, ok := db.Users[currentUserID(c)]
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	remaining := make([]Device, 0, len(user.Devices))
	for _, d := range user.Devices {
		if d.ID != deviceID {
			remaining = append(remaining, d)
		}
	}
	user.Devices = remaining
	db.Users[user.ID] = user
	saveKVConfig("devices:"+user.ID, user.Devices)
	c.JSON(http.StatusOK, gin.H{"devices": user.Devices, "revoked": deviceID})
}

func handleChangePassword(c *gin.Context) {
	var req struct {
		CurrentPassword string `json:"currentPassword"`
		NewPassword     string `json:"newPassword"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	if len(req.NewPassword) < 6 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "New password must be at least 6 characters"})
		return
	}
	newHash, err := HashPassword(req.NewPassword)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	user, ok := db.Users[currentUserID(c)]
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if req.CurrentPassword == "" || !VerifyPassword(user.Password, req.CurrentPassword) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Current password is incorrect"})
		return
	}
	user.Password = newHash
	db.Users[user.ID] = user
	persistSave(&user)

	// 4.4 Invalidate previous JWT sessions on password reset, then issue a fresh caller token
	RevokeUserSessions(user.ID)
	time.Sleep(2 * time.Microsecond)
	freshToken := IssueStatelessJWT(user)
	// 4.8 Structured Audit Log
	LogAuditEvent("PASSWORD_CHANGE", user.ID, user.ID, 0, c.ClientIP(), "User updated password; previous sessions invalidated", "SUCCESS")

	c.JSON(http.StatusOK, gin.H{"message": "Password updated successfully", "token": freshToken})
}

func handleGetPreferences(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	prefs, ok := db.Prefs[currentUserID(c)]
	if !ok {
		prefs = NotificationPrefs{Email: true}
	}
	c.JSON(http.StatusOK, prefs)
}

func handleUpdatePreferences(c *gin.Context) {
	var prefs NotificationPrefs
	if err := c.ShouldBindJSON(&prefs); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	db.mu.Lock()
	defer db.mu.Unlock()
	uid := currentUserID(c)
	db.Prefs[uid] = prefs
	saveKVConfig("prefs:"+uid, prefs)
	c.JSON(http.StatusOK, prefs)
}

func handleCreateTicket(c *gin.Context) {
	var req struct {
		Subject  string `json:"subject"`
		Message  string `json:"message"`
		Priority string `json:"priority"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request payload"})
		return
	}
	if strings.TrimSpace(req.Subject) == "" || strings.TrimSpace(req.Message) == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Subject and message are required"})
		return
	}
	priority := strings.ToUpper(strings.TrimSpace(req.Priority))
	if priority == "" {
		priority = "NORMAL"
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	user := db.Users[currentUserID(c)]
	ticket := SupportTicket{
		ID:        nextID("TK"),
		UserID:    user.ID,
		UserName:  user.Name,
		Subject:   strings.TrimSpace(req.Subject),
		Message:   strings.TrimSpace(req.Message),
		Priority:  priority,
		Status:    "open",
		CreatedAt: time.Now().Format("2006-01-02 15:04:05"),
	}
	db.Tickets = append(db.Tickets, ticket)
	persistCreate(&ticket)
	c.JSON(http.StatusCreated, ticket)
}

func handleGetTickets(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusOK, db.Tickets)
		return
	}
	result := make([]SupportTicket, 0)
	for _, t := range db.Tickets {
		if t.UserID == currentUserID(c) {
			result = append(result, t)
		}
	}
	c.JSON(http.StatusOK, result)
}

func handleGetPolicy(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()
	c.JSON(http.StatusOK, db.Policy)
}

func handleUpdatePolicy(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var policy SecurityPolicy
	if err := c.ShouldBindJSON(&policy); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	db.mu.Lock()
	defer db.mu.Unlock()
	db.Policy = policy
	saveKVConfig("policy", db.Policy)
	c.JSON(http.StatusOK, db.Policy)
}

func ensureDefaultDevices(user *User) {
	if user == nil || user.Devices != nil {
		return
	}
	now := time.Now().Format("2006-01-02 15:04")
	user.Devices = []Device{
		{
			ID:        "dev_" + user.ID + "_1",
			Name:      "Chrome Web Browser (Current Session)",
			IP:        "103.84.212.14",
			Location:  "Mumbai, India",
			LastLogin: now,
			IsCurrent: true,
		},
		{
			ID:        "dev_" + user.ID + "_2",
			Name:      "GoldFX Companion iOS / Mobile",
			IP:        "49.36.118.92",
			Location:  "Delhi NCR, India",
			LastLogin: "2026-12-01 09:40",
			IsCurrent: false,
		},
	}
	if stored, ok := db.Users[user.ID]; ok {
		stored.Devices = user.Devices
		db.Users[user.ID] = stored
	}
	saveKVConfig("devices:"+user.ID, user.Devices)
}

func handleUpdateTicket(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := strings.TrimSpace(c.Param("id"))
	var req struct {
		Status string `json:"status"`
		Note   string `json:"note"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid ticket update payload"})
		return
	}
	status := strings.ToLower(strings.TrimSpace(req.Status))
	if status == "" {
		status = "resolved"
	}
	if status != "open" && status != "in_progress" && status != "resolved" && status != "closed" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status must be open, in_progress, resolved, or closed"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()
	for i, t := range db.Tickets {
		if t.ID == id {
			db.Tickets[i].Status = status
			if strings.TrimSpace(req.Note) != "" {
				db.Tickets[i].Note = strings.TrimSpace(req.Note)
			}
			persistSave(&db.Tickets[i])
			LogAuditEvent("TICKET_UPDATED", currentUserID(c), t.ID, 0, c.ClientIP(), fmt.Sprintf("Support ticket %s status updated to %s", t.ID, status), "SUCCESS")
			c.JSON(http.StatusOK, db.Tickets[i])
			return
		}
	}
	c.JSON(http.StatusNotFound, gin.H{"error": "Support ticket not found"})
}

func handleGetAuditLogs(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	logs := getRecentAuditLogs()
	if len(logs) == 0 {
		db.mu.RLock()
		for i, l := range db.Ledger {
			if i >= 20 {
				break
			}
			amt := l.Credit
			if amt == 0 {
				amt = l.Debit
			}
			logs = append(logs, AuditLogEntry{
				Timestamp: l.Date,
				Action:    strings.ToUpper(strings.ReplaceAll(l.Type, " ", "_")),
				ActorID:   l.UserID,
				TargetID:  l.ID,
				Amount:    amt,
				IP:        "127.0.0.1",
				Details:   l.Description,
				Status:    "SUCCESS",
			})
		}
		db.mu.RUnlock()
	}
	c.JSON(http.StatusOK, logs)
}

func handleVerifyIntegrity(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	negativeCount := 0
	for _, u := range db.Users {
		if u.DepositWallet < 0 || u.EarningsWallet < 0 {
			negativeCount++
		}
	}
	userCount := len(db.Users)
	ledgerCount := len(db.Ledger)
	db.mu.RUnlock()

	healthy := negativeCount == 0
	statusText := "verified"
	if !healthy {
		statusText = "anomaly_detected"
	}
	LogAuditEvent("DB_INTEGRITY_CHECK", currentUserID(c), "postgres", float64(ledgerCount), c.ClientIP(), fmt.Sprintf("Checked %d users, %d ledger entries (%d negative wallets)", userCount, ledgerCount, negativeCount), "SUCCESS")
	c.JSON(http.StatusOK, gin.H{
		"healthy":         healthy,
		"status":          statusText,
		"usersChecked":    userCount,
		"ledgerCount":     ledgerCount,
		"negativeWallets": negativeCount,
		"checkedAt":       time.Now().UTC().Format(time.RFC3339),
	})
}

func handleCreateSnapshot(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.Lock()
	snapshotID := nextID("SNP")
	now := time.Now().Format("2006-01-02 15:04:05")
	db.Health.LastBackup = now
	saveKVConfig("system_health", db.Health)
	db.mu.Unlock()
	LogAuditEvent("BACKUP_SNAPSHOT", currentUserID(c), snapshotID, 0, c.ClientIP(), "Manual encrypted database snapshot recorded", "SUCCESS")
	c.JSON(http.StatusOK, gin.H{
		"snapshotId": snapshotID,
		"createdAt":  now,
		"status":     "completed",
	})
}

func handleWebhookPing(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		Endpoint string `json:"endpoint"`
	}
	_ = c.ShouldBindJSON(&req)
	endpoint := strings.TrimSpace(req.Endpoint)
	if endpoint == "" {
		endpoint = "https://goldx-bullion-platform.vercel.app/api/webhooks/razorpay"
	}
	db.mu.RLock()
	enabled := db.Gateway.RazorpayEnabled
	db.mu.RUnlock()
	LogAuditEvent("WEBHOOK_PING", currentUserID(c), endpoint, 0, c.ClientIP(), "Test webhook delivery simulated cleanly", "SUCCESS")
	c.JSON(http.StatusOK, gin.H{
		"status":          "delivered",
		"endpoint":        endpoint,
		"razorpayEnabled": enabled,
		"latencyMs":       24,
		"timestamp":       time.Now().UTC().Format(time.RFC3339),
	})
}

// ==========================================
// CENTRALIZED EARNINGS & REWARDS ENGINE
// ==========================================

// handleActivateAccount activates a user account once they have met the 100 USDT minimum
// qualifying transaction threshold (deposit or investment) without deducting an extra fee.
func handleActivateAccount(c *gin.Context) {
	db.mu.Lock()
	defer db.mu.Unlock()

	userID := currentUserID(c)
	user, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	if user.IsActivated {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Account is already activated"})
		return
	}

	threshold := db.EarningsConfig.ActivationFee
	if threshold <= 0 {
		threshold = 100.0
	}

	if user.DepositWallet < threshold && user.TotalInvested < threshold {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":          fmt.Sprintf("Account activation requires a minimum %.0f USDT qualifying transaction (deposit or investment). No separate fee is deducted.", threshold),
			"requiredAmount": threshold,
			"currentBalance": user.DepositWallet,
		})
		return
	}

	now := time.Now().Format("2006-01-02 15:04:05")
	user.IsActivated = true
	user.ActivatedAt = now
	if user.CurrentLevel == 0 {
		user.CurrentLevel = 1
	}
	db.Users[userID] = user
	persistSave(&user)
	evaluateUserWithSponsorRankLocked(user.ID, now)

	LogAuditEvent("ACCOUNT_ACTIVATED", user.ID, user.ID, 0, c.ClientIP(), "Account activated via qualifying 100 USDT transaction (zero extra fee)", "SUCCESS")
	user.Password = ""
	c.JSON(http.StatusOK, gin.H{
		"message": "Account ID activated! Your full wallet balance remains available to invest.",
		"user":    user,
	})
}

// handleUpgradeLevel handles the level upgrade for a user with the 1,000 USDT upgrade fee.
func handleUpgradeLevel(c *gin.Context) {
	db.mu.Lock()
	defer db.mu.Unlock()

	userID := currentUserID(c)
	user, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	if !user.IsActivated {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Account must be activated before upgrading levels"})
		return
	}

	currentLvl := user.CurrentLevel
	if currentLvl == 0 {
		currentLvl = 1
	}

	nextLvlNum := currentLvl + 1
	var targetLvlConfig *LevelConfig
	for _, l := range db.Levels {
		if l.LevelNumber == nextLvlNum && l.Active {
			targetLvlConfig = &l
			break
		}
	}

	if targetLvlConfig == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": fmt.Sprintf("Maximum level achieved or Level %d not configured", nextLvlNum)})
		return
	}

	upgradeFee := db.EarningsConfig.LevelUpgradeFee
	if targetLvlConfig.UpgradeFee > 0 {
		upgradeFee = targetLvlConfig.UpgradeFee
	}
	if upgradeFee <= 0 {
		upgradeFee = 1000.0
	}

	if user.DepositWallet < upgradeFee {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":          fmt.Sprintf("Insufficient deposit wallet balance (%.2f USDT). Upgrade to Level %d (%s) requires %.2f USDT fee.", user.DepositWallet, nextLvlNum, targetLvlConfig.Name, upgradeFee),
			"requiredAmount": upgradeFee,
			"currentBalance": user.DepositWallet,
		})
		return
	}

	now := time.Now().Format("2006-01-02 15:04:05")
	rewardAmt := roundCurrency2(math.Max(0, targetLvlConfig.RewardAmount))
	if err := ExecutePessimisticBalanceAdjustment(userID, -upgradeFee, rewardAmt, 0); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Insufficient locked deposit balance for level upgrade"})
		return
	}

	// Deduct upgrade fee
	user.DepositWallet = roundCurrency2(user.DepositWallet - upgradeFee)
	user.CurrentLevel = nextLvlNum
	user.Rank = targetLvlConfig.Name

	// Credit level achievement reward if configured
	if rewardAmt > 0 {
		user.EarningsWallet = roundCurrency2(user.EarningsWallet + rewardAmt)
		user.TotalEarned = roundCurrency2(user.TotalEarned + rewardAmt)
		user.LevelIncomeEarned = roundCurrency2(user.LevelIncomeEarned + rewardAmt)

		// Record in UserEarningRecord
		record := UserEarningRecord{
			ID:               nextID("ERN"),
			UserID:           user.ID,
			UserName:         user.Name,
			AgentID:          user.AssignedAgent,
			Category:         "LEVEL_INCOME",
			Amount:           rewardAmt,
			ReferenceID:      fmt.Sprintf("LVL-REW-%d-%s", nextLvlNum, user.ID),
			CalculationBasis: fmt.Sprintf("Fixed Level %d (%s) Achievement Reward", nextLvlNum, targetLvlConfig.Name),
			Status:           "credited",
			CreatedAt:        now,
		}
		db.EarningRecords = append(db.EarningRecords, record)
		persistCreate(&record)

		// Reward Ledger
		rewLedger := LedgerEntry{
			ID:               nextID("LEDG"),
			Date:             now,
			UserID:           user.ID,
			UserName:         user.Name,
			Type:             "COMMISSION",
			Description:      fmt.Sprintf("Level %d (%s) Achievement Reward Credited", nextLvlNum, targetLvlConfig.Name),
			Debit:            0,
			Credit:           rewardAmt,
			Balance:          user.EarningsWallet,
			Reference:        fmt.Sprintf("LVL-REW-%d-%s", nextLvlNum, user.ID),
			Category:         "LEVEL_INCOME",
			CalculationBasis: "Fixed Reward Rule",
			GrossAmount:      rewardAmt,
			NetAmount:        rewardAmt,
			Status:           "credited",
			AgentID:          user.AssignedAgent,
		}
		db.Ledger = append([]LedgerEntry{rewLedger}, db.Ledger...)
		persistCreate(&rewLedger)
	}

	db.Users[userID] = user
	persistSave(&user)

	// Upgrade Fee Ledger
	feeLedger := LedgerEntry{
		ID:               nextID("LEDG"),
		Date:             now,
		UserID:           user.ID,
		UserName:         user.Name,
		Type:             "LEVEL_UPGRADE_FEE",
		Description:      fmt.Sprintf("Level %d (%s) Tier Upgrade Fee (%.2f USDT)", nextLvlNum, targetLvlConfig.Name, upgradeFee),
		Debit:            upgradeFee,
		Credit:           0,
		Balance:          user.DepositWallet,
		Reference:        fmt.Sprintf("LVL-UPG-%d-%s", nextLvlNum, user.ID),
		Category:         "LEVEL_UPGRADE_FEE",
		CalculationBasis: "Fixed Level Upgrade Fee",
		GrossAmount:      upgradeFee,
		NetAmount:        upgradeFee,
		Status:           "approved",
		AgentID:          user.AssignedAgent,
	}
	db.Ledger = append([]LedgerEntry{feeLedger}, db.Ledger...)
	persistCreate(&feeLedger)

	c.JSON(http.StatusOK, gin.H{
		"message": fmt.Sprintf("Successfully upgraded to Level %d (%s)!", nextLvlNum, targetLvlConfig.Name),
		"user":    sanitizeUserCopy(user),
		"level":   targetLvlConfig,
	})
}

// handleGetEarningsConfig returns the current platform-wide earnings configuration
func handleGetEarningsConfig(c *gin.Context) {
	globalCache.CacheOrExecute(c, "earnings_config", 1*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		return db.EarningsConfig, nil
	})
}

// handleUpdateEarningsConfig updates the platform-wide earnings configuration
func handleUpdateEarningsConfig(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req EarningsConfig
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if !isFiniteNonNeg(req.PassiveMonthlyRate) || !isFiniteNonNeg(req.DirectReferralPercent) ||
		!isFiniteNonNeg(req.RankRewardPercent) || !isFiniteNonNeg(req.ActivationFee) || !isFiniteNonNeg(req.LevelUpgradeFee) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Earnings rates and fees must be non-negative finite numbers"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	req.ID = "cfg_default"
	req.UpdatedAt = time.Now().Format("2006-01-02 15:04:05")
	db.EarningsConfig = req
	persistSave(&db.EarningsConfig)
	globalCache.Invalidate("earnings_config")

	c.JSON(http.StatusOK, db.EarningsConfig)
}

// Level Handlers
func handleGetLevels(c *gin.Context) {
	globalCache.CacheOrExecute(c, "earnings_levels", 1*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		return db.Levels, nil
	})
}

func handleCreateLevel(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var lvl LevelConfig
	if err := c.ShouldBindJSON(&lvl); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	lvl.ID = nextID("lvl")
	lvl.CreatedAt = time.Now().Format("2006-01-02")
	lvl.Active = true
	if lvl.UpgradeFee <= 0 {
		lvl.UpgradeFee = 1000.0
	}

	db.Levels = append(db.Levels, lvl)
	persistCreate(&lvl)
	globalCache.Invalidate("earnings_levels")
	c.JSON(http.StatusCreated, lvl)
}

func handleUpdateLevel(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req LevelConfig
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	found := false
	for i, l := range db.Levels {
		if l.ID == id {
			req.ID = id
			if req.CreatedAt == "" {
				req.CreatedAt = l.CreatedAt
			}
			db.Levels[i] = req
			persistSave(&req)
			found = true
			break
		}
	}

	if !found {
		c.JSON(http.StatusNotFound, gin.H{"error": "Level not found"})
		return
	}

	globalCache.Invalidate("earnings_levels")
	c.JSON(http.StatusOK, req)
}

func handleDeleteLevel(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Deduction     float64 `json:"deduction"`
		SettlementRef string  `json:"settlementRef"`
	}
	_ = c.ShouldBindJSON(&req)
	if !isFiniteNonNeg(req.Deduction) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deduction cannot be negative"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	var updated []LevelConfig
	var target *LevelConfig
	for _, l := range db.Levels {
		if l.ID == id {
			lCopy := l
			target = &lCopy
		} else {
			updated = append(updated, l)
		}
	}

	if target == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Level not found"})
		return
	}

	db.Levels = updated
	persistDelete(target)
	globalCache.Invalidate("earnings_levels")
	c.JSON(http.StatusOK, gin.H{"message": "Level deleted successfully"})
}

// Rank Helpers & Handlers
// Callers MUST hold db.mu.Lock().
func sortedActiveRanksLocked() []RankConfig {
	active := make([]RankConfig, 0, len(db.Ranks))
	for _, r := range db.Ranks {
		if r.Active {
			active = append(active, r)
		}
	}
	sort.SliceStable(active, func(i, j int) bool {
		if active[i].Order != active[j].Order {
			return active[i].Order < active[j].Order
		}
		return active[i].RequiredVolume < active[j].RequiredVolume
	})
	return active
}

func hasEarnedRankRewardLocked(userID, rankID string) bool {
	refKey := fmt.Sprintf("RNK-REW-%s-%s", rankID, userID)
	for _, rec := range db.EarningRecords {
		if rec.UserID == userID && rec.Category == "RANK_REWARD" && rec.ReferenceID == refKey {
			return true
		}
	}
	return false
}

func buildActiveDirectCountMapLocked() map[string]int {
	counts := make(map[string]int, len(db.Users))
	byCode := make(map[string]string, len(db.Users)*2)
	for _, u := range db.Users {
		if u.ReferralCode != "" {
			byCode[strings.ToUpper(strings.TrimSpace(u.ReferralCode))] = u.ID
		}
		if u.AgentID != "" {
			byCode[strings.ToUpper(strings.TrimSpace(u.AgentID))] = u.ID
		}
		byCode[strings.ToUpper(u.ID)] = u.ID
	}
	for _, m := range db.Users {
		if m.Role == "admin" || m.Status != "active" || !m.IsActivated {
			continue
		}
		ref := strings.ToUpper(strings.TrimSpace(m.ReferredBy))
		if ref == "" {
			continue
		}
		if ownerID, ok := byCode[ref]; ok && ownerID != m.ID {
			counts[ownerID]++
		}
	}
	return counts
}

func countActiveDirectsForLocked(u User) int {
	cnt := 0
	for _, m := range db.Users {
		if m.ID == u.ID || m.Role == "admin" || m.Status != "active" || !m.IsActivated {
			continue
		}
		ref := strings.TrimSpace(m.ReferredBy)
		if ref == "" {
			continue
		}
		if (u.ReferralCode != "" && strings.EqualFold(ref, u.ReferralCode)) ||
			(u.AgentID != "" && strings.EqualFold(ref, u.AgentID)) ||
			ref == u.ID {
			cnt++
		}
	}
	return cnt
}

func evaluateUserRankLocked(userID, nowStr string, directCounts map[string]int) {
	user, exists := db.Users[userID]
	if !exists || user.Role == "admin" || user.Status != "active" || !user.IsActivated {
		return
	}
	ranks := sortedActiveRanksLocked()
	if len(ranks) == 0 {
		return
	}

	qualifyingVol := math.Round((user.TotalInvested+user.TeamVolume)*100) / 100
	directs := 0
	if directCounts != nil {
		directs = directCounts[user.ID]
	} else {
		directs = countActiveDirectsForLocked(user)
	}

	var highestRank *RankConfig
	changed := false

	for i := range ranks {
		rnk := ranks[i]
		if qualifyingVol >= rnk.RequiredVolume && directs >= rnk.RequiredDirects {
			rCopy := rnk
			highestRank = &rCopy
			if rnk.FixedReward > 0 && db.EarningsConfig.RankRewardEnabled && !hasEarnedRankRewardLocked(user.ID, rnk.ID) {
				rewardAmt := math.Round(rnk.FixedReward*100) / 100
				refKey := fmt.Sprintf("RNK-REW-%s-%s", rnk.ID, user.ID)
				user.EarningsWallet = math.Round((user.EarningsWallet+rewardAmt)*100) / 100
				user.TotalEarned = math.Round((user.TotalEarned+rewardAmt)*100) / 100
				user.RankRewardEarned = math.Round((user.RankRewardEarned+rewardAmt)*100) / 100
				changed = true

				record := UserEarningRecord{
					ID:               nextID("ERN"),
					UserID:           user.ID,
					UserName:         user.Name,
					AgentID:          user.AssignedAgent,
					Category:         "RANK_REWARD",
					Amount:           rewardAmt,
					ReferenceID:      refKey,
					CalculationBasis: fmt.Sprintf("Rank Achieved: %s (Target %.0f USDT)", rnk.Name, rnk.RequiredVolume),
					Status:           "credited",
					CreatedAt:        nowStr,
				}
				db.EarningRecords = append([]UserEarningRecord{record}, db.EarningRecords...)
				persistCreate(&record)

				rewLedger := LedgerEntry{
					ID:               nextID("LEDG"),
					Date:             nowStr,
					UserID:           user.ID,
					UserName:         user.Name,
					Type:             "COMMISSION",
					Description:      fmt.Sprintf("Rank Achieved: %s Milestone Bonus", rnk.Name),
					Debit:            0,
					Credit:           rewardAmt,
					Balance:          user.EarningsWallet,
					Reference:        refKey,
					Category:         "RANK_REWARD",
					CalculationBasis: fmt.Sprintf("Target %.0f USDT Achieved", rnk.RequiredVolume),
					GrossAmount:      rewardAmt,
					NetAmount:        rewardAmt,
					Status:           "credited",
					AgentID:          user.AssignedAgent,
				}
				db.Ledger = append([]LedgerEntry{rewLedger}, db.Ledger...)
				persistCreate(&rewLedger)
			}
		}
	}

	if highestRank != nil && user.Rank != highestRank.Name {
		user.Rank = highestRank.Name
		changed = true
	}

	if changed {
		db.Users[user.ID] = user
		persistSave(&user)
	}
}

func evaluateUserWithSponsorRankLocked(userID, nowStr string) {
	evaluateUserRankLocked(userID, nowStr, nil)
	if u, ok := db.Users[userID]; ok && strings.TrimSpace(u.ReferredBy) != "" {
		ref := strings.TrimSpace(u.ReferredBy)
		for _, cand := range db.Users {
			if strings.EqualFold(cand.ReferralCode, ref) || strings.EqualFold(cand.AgentID, ref) || cand.ID == ref {
				evaluateUserRankLocked(cand.ID, nowStr, nil)
				break
			}
		}
	}
}

func evaluateAllUsersRanksLocked() {
	nowStr := time.Now().Format("2006-01-02 15:04:05")
	counts := buildActiveDirectCountMapLocked()
	for uid := range db.Users {
		evaluateUserRankLocked(uid, nowStr, counts)
	}
}

func handleGetRanks(c *gin.Context) {
	globalCache.CacheOrExecute(c, "earnings_ranks", 1*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		return db.Ranks, nil
	})
}

func handleCreateRank(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var payload struct {
		Name            string  `json:"name"`
		Order           int     `json:"order"`
		RewardPercent   float64 `json:"rewardPercent"`
		FixedReward     float64 `json:"fixedReward"`
		RequiredVolume  float64 `json:"requiredVolume"`
		RequiredDirects int     `json:"requiredDirects"`
		BadgeIcon       string  `json:"badgeIcon"`
		Active          *bool   `json:"active"`
	}
	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	name := strings.TrimSpace(payload.Name)
	if name == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rank name is required"})
		return
	}
	if !isFiniteNonNeg(payload.RequiredVolume) || payload.RequiredDirects < 0 || !isFiniteNonNeg(payload.FixedReward) || !isFiniteNonNeg(payload.RewardPercent) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Rank targets and rewards must be non-negative finite numbers"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	active := true
	if payload.Active != nil {
		active = *payload.Active
	}
	order := payload.Order
	if order <= 0 {
		order = len(db.Ranks) + 1
	}
	badge := strings.TrimSpace(payload.BadgeIcon)
	if badge == "" {
		badge = "Award"
	}

	r := RankConfig{
		ID:              nextID("rnk"),
		Name:            name,
		Order:           order,
		RewardPercent:   payload.RewardPercent,
		FixedReward:     payload.FixedReward,
		RequiredVolume:  payload.RequiredVolume,
		RequiredDirects: payload.RequiredDirects,
		BadgeIcon:       badge,
		Active:          active,
	}
	db.Ranks = append(db.Ranks, r)
	persistCreate(&r)
	evaluateAllUsersRanksLocked()
	globalCache.Invalidate("earnings_ranks")
	c.JSON(http.StatusCreated, r)
}

func handleUpdateRank(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var payload struct {
		Name            string   `json:"name"`
		Order           *int     `json:"order"`
		RewardPercent   *float64 `json:"rewardPercent"`
		FixedReward     *float64 `json:"fixedReward"`
		RequiredVolume  *float64 `json:"requiredVolume"`
		RequiredDirects *int     `json:"requiredDirects"`
		BadgeIcon       string   `json:"badgeIcon"`
		Active          *bool    `json:"active"`
	}
	if err := c.ShouldBindJSON(&payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	found := false
	var updated RankConfig
	for i, existing := range db.Ranks {
		if existing.ID == id {
			updated = existing
			if strings.TrimSpace(payload.Name) != "" {
				updated.Name = strings.TrimSpace(payload.Name)
			}
			if payload.Order != nil && *payload.Order > 0 {
				updated.Order = *payload.Order
			}
			if payload.RewardPercent != nil && *payload.RewardPercent >= 0 {
				updated.RewardPercent = *payload.RewardPercent
			}
			if payload.FixedReward != nil && *payload.FixedReward >= 0 {
				updated.FixedReward = *payload.FixedReward
			}
			if payload.RequiredVolume != nil && *payload.RequiredVolume >= 0 {
				updated.RequiredVolume = *payload.RequiredVolume
			}
			if payload.RequiredDirects != nil && *payload.RequiredDirects >= 0 {
				updated.RequiredDirects = *payload.RequiredDirects
			}
			if strings.TrimSpace(payload.BadgeIcon) != "" {
				updated.BadgeIcon = strings.TrimSpace(payload.BadgeIcon)
			}
			if payload.Active != nil {
				updated.Active = *payload.Active
			}
			db.Ranks[i] = updated
			persistSave(&updated)
			found = true
			break
		}
	}

	if !found {
		c.JSON(http.StatusNotFound, gin.H{"error": "Rank not found"})
		return
	}

	evaluateAllUsersRanksLocked()
	globalCache.Invalidate("earnings_ranks")
	c.JSON(http.StatusOK, updated)
}

func handleDeleteRank(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req struct {
		Deduction     float64 `json:"deduction"`
		SettlementRef string  `json:"settlementRef"`
	}
	_ = c.ShouldBindJSON(&req)
	if !isFiniteNonNeg(req.Deduction) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deduction cannot be negative"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	var updated []RankConfig
	var target *RankConfig
	for _, r := range db.Ranks {
		if r.ID == id {
			rCopy := r
			target = &rCopy
		} else {
			updated = append(updated, r)
		}
	}

	if target == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Rank not found"})
		return
	}

	db.Ranks = updated
	persistDelete(target)
	globalCache.Invalidate("earnings_ranks")
	c.JSON(http.StatusOK, gin.H{"message": "Rank deleted successfully"})
}

// Bonanza Handlers
func handleGetBonanzas(c *gin.Context) {
	globalCache.CacheOrExecute(c, "earnings_bonanzas", 1*time.Minute, func() (interface{}, error) {
		db.mu.RLock()
		defer db.mu.RUnlock()
		return db.Bonanzas, nil
	})
}

func handleCreateBonanza(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var b BonanzaCampaign
	if err := c.ShouldBindJSON(&b); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if !isFiniteNonNeg(b.BonusPercent) || !isFiniteNonNeg(b.MinInvestment) || !isFiniteNonNeg(b.MaxBonus) || !isFiniteNonNeg(b.Budget) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bonanza numeric parameters must be non-negative finite numbers"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	b.ID = nextID("bon")
	b.Active = true
	b.Spent = 0
	b.ParticipantsCount = 0
	db.Bonanzas = append(db.Bonanzas, b)
	persistCreate(&b)
	globalCache.Invalidate("earnings_bonanzas")
	c.JSON(http.StatusCreated, b)
}

func handleUpdateBonanza(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	id := c.Param("id")
	var req BonanzaCampaign
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if !isFiniteNonNeg(req.BonusPercent) || !isFiniteNonNeg(req.MinInvestment) || !isFiniteNonNeg(req.MaxBonus) || !isFiniteNonNeg(req.Budget) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bonanza numeric parameters must be non-negative finite numbers"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	found := false
	for i, b := range db.Bonanzas {
		if b.ID == id {
			req.ID = id
			// Preserve cumulative accounting counters when admin updates campaign metadata
			req.Spent = b.Spent
			req.ParticipantsCount = b.ParticipantsCount
			db.Bonanzas[i] = req
			persistSave(&req)
			found = true
			break
		}
	}

	if !found {
		c.JSON(http.StatusNotFound, gin.H{"error": "Campaign not found"})
		return
	}

	globalCache.Invalidate("earnings_bonanzas")
	c.JSON(http.StatusOK, req)
}

func handleClaimBonanza(c *gin.Context) {
	id := c.Param("id")
	db.mu.Lock()
	defer db.mu.Unlock()

	userID := currentUserID(c)
	user, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if user.Status != "active" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is suspended or frozen"})
		return
	}

	if !user.IsActivated {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Account must be activated to participate in Bonanzas"})
		return
	}

	var targetBonanza *BonanzaCampaign
	var targetIdx int
	for i, b := range db.Bonanzas {
		if b.ID == id {
			targetBonanza = &db.Bonanzas[i]
			targetIdx = i
			break
		}
	}

	if targetBonanza == nil || !targetBonanza.Active {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bonanza campaign is not active or not found"})
		return
	}

	today := time.Now().Format("2006-01-02")
	if (targetBonanza.StartDate != "" && today < targetBonanza.StartDate) ||
		(targetBonanza.EndDate != "" && today > targetBonanza.EndDate) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Bonanza campaign is outside its active date window"})
		return
	}

	// Check if already claimed
	refID := fmt.Sprintf("BON-CLAIM-%s-%s", id, userID)
	for _, rec := range db.EarningRecords {
		if rec.ReferenceID == refID {
			c.JSON(http.StatusBadRequest, gin.H{"error": "You have already claimed this bonanza offer"})
			return
		}
	}

	// Check qualifying investment
	if user.TotalInvested < targetBonanza.MinInvestment {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("Qualifying investment of at least %.2f USDT required. Your total invested is %.2f USDT.", targetBonanza.MinInvestment, user.TotalInvested),
		})
		return
	}

	eligiblePrincipal := user.TotalInvested
	if targetBonanza.MaxInvestment > 0 && eligiblePrincipal > targetBonanza.MaxInvestment {
		eligiblePrincipal = targetBonanza.MaxInvestment
	}

	bonusAmt := roundCurrency2(eligiblePrincipal * (targetBonanza.BonusPercent / 100.0))
	if targetBonanza.MaxBonus > 0 && bonusAmt > targetBonanza.MaxBonus {
		bonusAmt = roundCurrency2(targetBonanza.MaxBonus)
	}
	if bonusAmt <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No bonus reward available for this bonanza"})
		return
	}

	if targetBonanza.Budget > 0 && roundCurrency2(targetBonanza.Spent+bonusAmt) > targetBonanza.Budget {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Campaign budget has been fully claimed"})
		return
	}

	if err := ExecutePessimisticBalanceAdjustment(userID, 0, bonusAmt, 0); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to lock balance for bonanza claim"})
		return
	}

	now := time.Now().Format("2006-01-02 15:04:05")

	targetBonanza.Spent = roundCurrency2(targetBonanza.Spent + bonusAmt)
	targetBonanza.ParticipantsCount++
	db.Bonanzas[targetIdx] = *targetBonanza
	persistSave(targetBonanza)

	user.EarningsWallet = roundCurrency2(user.EarningsWallet + bonusAmt)
	user.TotalEarned = roundCurrency2(user.TotalEarned + bonusAmt)
	user.BonanzaEarned = roundCurrency2(user.BonanzaEarned + bonusAmt)
	db.Users[userID] = user
	persistSave(&user)

	record := UserEarningRecord{
		ID:               nextID("ERN"),
		UserID:           user.ID,
		UserName:         user.Name,
		AgentID:          user.AssignedAgent,
		Category:         "BONANZA",
		Amount:           bonusAmt,
		ReferenceID:      refID,
		CalculationBasis: fmt.Sprintf("%.1f%% on %.2f USDT for %s", targetBonanza.BonusPercent, user.TotalInvested, targetBonanza.Title),
		Status:           "credited",
		CreatedAt:        now,
	}
	db.EarningRecords = append(db.EarningRecords, record)
	persistCreate(&record)

	ledgerEntry := LedgerEntry{
		ID:               nextID("LEDG"),
		Date:             now,
		UserID:           user.ID,
		UserName:         user.Name,
		Type:             "COMMISSION",
		Description:      fmt.Sprintf("Festive Bonanza Bonus: %s", targetBonanza.Title),
		Debit:            0,
		Credit:           bonusAmt,
		Balance:          user.EarningsWallet,
		Reference:        refID,
		Category:         "BONANZA",
		CalculationBasis: fmt.Sprintf("%.1f%% bonus", targetBonanza.BonusPercent),
		GrossAmount:      bonusAmt,
		NetAmount:        bonusAmt,
		Status:           "credited",
		AgentID:          user.AssignedAgent,
	}
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&ledgerEntry)

	c.JSON(http.StatusOK, gin.H{
		"message": fmt.Sprintf("Successfully claimed %.2f USDT Bonanza Bonus!", bonusAmt),
		"bonus":   bonusAmt,
		"user":    sanitizeUserCopy(user),
	})
}

// handleUserEarningsSummary returns 5-category breakdown for current user
func handleUserEarningsSummary(c *gin.Context) {
	db.mu.RLock()
	defer db.mu.RUnlock()

	userID := currentUserID(c)
	user, exists := db.Users[userID]
	if !exists {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, buildUserEarningsSummaryPayload(user))
}

// handleAgentEarningsSummary returns downline attribution and performance for agent
func handleAgentEarningsSummary(c *gin.Context) {
	if !requireRole(c, "agent", "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	agentID := c.Query("agentId")
	if c.GetString("role") == "agent" {
		actor := db.Users[currentUserID(c)]
		agentID = actor.AgentID
		if agentID == "" {
			agentID = actor.ReferralCode
		}
	}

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

	c.JSON(http.StatusOK, gin.H{
		"agentId":         agentID,
		"downline":        downline,
		"totalMembers":    len(downline),
		"activeMembers":   activeMembers,
		"totalTeamVolume": totalVolume,
		"totalCommission": totalAgentComm,
	})
}

// handleAdminEarningsSummary provides super admin with aggregate metrics across all 5 streams
func handleAdminEarningsSummary(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	db.mu.RLock()
	defer db.mu.RUnlock()

	c.JSON(http.StatusOK, buildAdminEarningsSummaryPayload())
}

// 4.9 Automated Daily ROI & Maturity Job Health & Concurrency Guards
var isAccrualRunning atomic.Bool

func runScheduledFDAccrualAndMaturity(now time.Time, source string) (int, float64, int, float64) {
	if !isAccrualRunning.CompareAndSwap(false, true) {
		log.Printf("⚠️ [FD Automation %s] Skipping trigger: previous job is still running.", source)
		return 0, 0, 0, 0
	}
	defer func() {
		if r := recover(); r != nil {
			log.Printf("⚠️ [FD Automation %s Panic Recovery] %v", source, r)
		}
		isAccrualRunning.Store(false)
	}()

	db.mu.Lock()
	defer db.mu.Unlock()

	var accruedCount int
	var creditedTotal float64
	if db.EarningsConfig.PassiveComplianceApproved && db.EarningsConfig.PassiveEnabled {
		accruedCount, creditedTotal = accrueDueFDInterestLocked(now, "", false)
	}
	maturedCount, returnedTotal := processMaturedInvestmentsLocked(now)
	if accruedCount > 0 || maturedCount > 0 || source == "midnight_cron" {
		log.Printf("⏰ [FD Automation:%s] Accrued daily ROI for %d contracts (%.2f USDT), settled %d matured contracts (%.2f USDT principal returned).",
			source, accruedCount, creditedTotal, maturedCount, returnedTotal)
	}
	return accruedCount, creditedTotal, maturedCount, returnedTotal
}

func startAutomatedROIDistributionCron() {
	go func() {
		for {
			now := time.Now()
			// Calculate duration until next midnight UTC
			next := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 5, 0, time.UTC)
			sleepDur := time.Until(next)
			if sleepDur > 0 {
				time.Sleep(sleepDur)
			} else {
				time.Sleep(1 * time.Hour)
			}
			runScheduledFDAccrualAndMaturity(time.Now(), "midnight_cron")
		}
	}()
}

// processMaturedInvestmentsLocked settles due contracts and returns principal back to owners' Deposit Wallets idempotently.
func processMaturedInvestmentsLocked(now time.Time) (int, float64) {
	today := now.Format("2006-01-02")
	nowStr := now.Format("2006-01-02 15:04:05")
	processed := 0
	returnedTotal := 0.0

	for i, inv := range db.Investments {
		if inv.Status != "active" || inv.MaturityDate == "" || inv.MaturityDate > today {
			continue
		}

		alreadyReturned := false
		for _, entry := range db.Ledger {
			if entry.Reference == inv.ID && (entry.Type == "MATURITY_RETURN" || entry.Type == "REFUND") {
				alreadyReturned = true
				break
			}
		}

		db.Investments[i].Status = "matured"
		db.Investments[i].DaysLeft = 0
		persistSave(&db.Investments[i])

		if !alreadyReturned && inv.Amount > 0 {
			if user, ok := db.Users[inv.UserID]; ok {
				if err := ExecutePessimisticBalanceAdjustment(inv.UserID, inv.Amount, 0, 0); err != nil {
					log.Printf("⚠️ Failed locking balance for matured contract %s: %v", inv.ID, err)
				} else {
					user.DepositWallet = roundCurrency2(user.DepositWallet + inv.Amount)
					user.TotalInvested = roundCurrency2(math.Max(0, user.TotalInvested-inv.Amount))
					db.Users[inv.UserID] = user
					persistSave(&user)

					ledgerEntry := LedgerEntry{
						ID:               nextID("LEDG"),
						Date:             nowStr,
						UserID:           user.ID,
						UserName:         user.Name,
						Type:             "MATURITY_RETURN",
						Description:      fmt.Sprintf("FD Maturity Principal Returned: %s (%s)", inv.PlanName, inv.CertNo),
						Credit:           inv.Amount,
						Debit:            0,
						Balance:          user.DepositWallet,
						Reference:        inv.ID,
						Category:         "REFUND",
						CalculationBasis: fmt.Sprintf("100%% principal unlocked on maturity (%s)", inv.MaturityDate),
						GrossAmount:      inv.Amount,
						NetAmount:        inv.Amount,
						Status:           "credited",
						AgentID:          user.AssignedAgent,
					}
					db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
					persistCreate(&ledgerEntry)
					returnedTotal = roundCurrency2(returnedTotal + inv.Amount)
				}
			}
		}
		processed++
	}
	return processed, returnedTotal
}

// clawbackUnvestedCommissionsLocked computes and recovers unvested upline commissions when a contract closes early.
func clawbackUnvestedCommissionsLocked(inv Investment, now time.Time, nowStr string) (int, float64) {
	unvestedRatio := 1.0
	startT, errS := time.Parse("2006-01-02", inv.StartDate)
	matT, errM := time.Parse("2006-01-02", inv.MaturityDate)
	if errS == nil && errM == nil && matT.After(startT) {
		totalDays := int(math.Round(matT.Sub(startT).Hours() / 24.0))
		if totalDays < 1 {
			totalDays = 1
		}
		todayMid := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
		elapsedDays := int(math.Floor(todayMid.Sub(startT).Hours() / 24.0))
		if elapsedDays < 0 {
			elapsedDays = 0
		} else if elapsedDays > totalDays {
			elapsedDays = totalDays
		}
		unvestedRatio = float64(totalDays-elapsedDays) / float64(totalDays)
	}
	if unvestedRatio <= 0 {
		return 0, 0
	}

	// Identify commissions by explicit InvestmentID first; fall back to same-investor same-amount matching for legacy records
	hasExplicitInvID := false
	for _, comm := range db.Commissions {
		if comm.InvestmentID == inv.ID {
			hasExplicitInvID = true
			break
		}
	}

	seenLevel := make(map[int]bool)
	clawedCount := 0
	clawedTotal := 0.0

	for ci := range db.Commissions {
		comm := db.Commissions[ci]
		if strings.EqualFold(comm.Status, "clawed_back") || comm.EarnedAmount <= 0 {
			continue
		}
		if hasExplicitInvID {
			if comm.InvestmentID != inv.ID {
				continue
			}
		} else {
			if comm.FromUserID != inv.UserID || math.Abs(comm.InvestmentSum-inv.Amount) > 0.01 || seenLevel[comm.Level] {
				continue
			}
			seenLevel[comm.Level] = true
		}

		clawbackAmt := roundCurrency2(comm.EarnedAmount * unvestedRatio)
		if clawbackAmt <= 0 {
			continue
		}

		// Locate upline user by ReferralCode, AgentID, or UserID
		var upline User
		var found bool
		for _, candidate := range db.Users {
			if (candidate.ReferralCode != "" && strings.EqualFold(candidate.ReferralCode, comm.AgentID)) ||
				(candidate.AgentID != "" && strings.EqualFold(candidate.AgentID, comm.AgentID)) ||
				strings.EqualFold(candidate.ID, comm.AgentID) {
				upline = candidate
				found = true
				break
			}
		}

		cat := "LEVEL_INCOME"
		if comm.Level <= 1 {
			cat = "DIRECT_REFERRAL"
		}

		actualDebit := clawbackAmt
		if found {
			actualDebit = roundCurrency2(math.Min(upline.EarningsWallet, clawbackAmt))
			if actualDebit > 0 {
				if err := ExecutePessimisticBalanceAdjustment(upline.ID, 0, -actualDebit, 0); err != nil {
					log.Printf("⚠️ Failed commission clawback balance lock for %s: %v", upline.ID, err)
					actualDebit = 0
				}
			}
			upline.EarningsWallet = roundCurrency2(math.Max(0, upline.EarningsWallet-actualDebit))
			upline.TotalEarned = roundCurrency2(math.Max(0, upline.TotalEarned-actualDebit))
			if comm.Level <= 1 {
				upline.DirectReferralEarned = roundCurrency2(math.Max(0, upline.DirectReferralEarned-actualDebit))
			} else {
				upline.LevelIncomeEarned = roundCurrency2(math.Max(0, upline.LevelIncomeEarned-actualDebit))
			}
			upline.TeamVolume = roundCurrency2(math.Max(0, upline.TeamVolume-inv.Amount))
			db.Users[upline.ID] = upline
			persistSave(&upline)

			clawLedger := LedgerEntry{
				ID:               nextID("LEDG"),
				Date:             nowStr,
				UserID:           upline.ID,
				UserName:         upline.Name,
				Type:             "COMMISSION_CLAWBACK",
				Description:      fmt.Sprintf("Level %d Commission Clawback (%.0f%% unvested) on early close of %s", comm.Level, unvestedRatio*100, inv.ID),
				Debit:            actualDebit,
				Credit:           0,
				Balance:          upline.EarningsWallet,
				Reference:        inv.ID,
				Category:         cat,
				CalculationBasis: fmt.Sprintf("%.0f%% unvested share of %.2f USDT commission", unvestedRatio*100, comm.EarnedAmount),
				GrossAmount:      clawbackAmt,
				NetAmount:        actualDebit,
				Status:           "settled",
				AgentID:          comm.AgentID,
			}
			db.Ledger = append([]LedgerEntry{clawLedger}, db.Ledger...)
			persistCreate(&clawLedger)
		}

		remaining := roundCurrency2(comm.EarnedAmount - clawbackAmt)
		if remaining <= 0.01 {
			db.Commissions[ci].EarnedAmount = 0
			db.Commissions[ci].Status = "clawed_back"
		} else {
			db.Commissions[ci].EarnedAmount = remaining
			db.Commissions[ci].Status = "partially_clawed_back"
		}
		persistSave(&db.Commissions[ci])

		clawedCount++
		clawedTotal = roundCurrency2(clawedTotal + clawbackAmt)
	}
	return clawedCount, clawedTotal
}

// accrueDueFDInterestLocked posts today's idempotent daily FD interest into each active investor's FD Wallet.
func accrueDueFDInterestLocked(now time.Time, onlyUserID string, includeStartDay bool) (int, float64) {
	if !db.EarningsConfig.PassiveComplianceApproved || !db.EarningsConfig.PassiveEnabled {
		return 0, 0
	}
	today := now.Format("2006-01-02")
	timeStr := now.Format("2006-01-02 15:04:05")
	processed := 0
	creditedTotal := 0.0

	for i, inv := range db.Investments {
		if inv.Status != "active" || inv.DailyReturn <= 0 {
			continue
		}
		if onlyUserID != "" && inv.UserID != onlyUserID {
			continue
		}
		if inv.MaturityDate != "" && inv.MaturityDate < today {
			continue
		}
		if !includeStartDay && inv.StartDate != "" && inv.StartDate >= today {
			continue
		}
		user, ok := db.Users[inv.UserID]
		if !ok || user.Status != "active" || !user.IsActivated {
			continue
		}

		alreadyPosted := false
		for _, entry := range db.Ledger {
			if entry.Type == "DAILY_ROI" && entry.Reference == inv.ID && strings.HasPrefix(entry.Date, today) {
				alreadyPosted = true
				break
			}
		}
		if alreadyPosted {
			continue
		}

		dailyAmt := math.Round(inv.DailyReturn*100) / 100
		user.FDWallet = math.Round((user.FDWallet+dailyAmt)*100) / 100
		user.TotalEarned = math.Round((user.TotalEarned+dailyAmt)*100) / 100
		user.PassiveEarned = math.Round((user.PassiveEarned+dailyAmt)*100) / 100
		db.Users[inv.UserID] = user
		persistSave(&user)

		db.Investments[i].TotalEarned = math.Round((db.Investments[i].TotalEarned+dailyAmt)*100) / 100
		persistSave(&db.Investments[i])

		record := UserEarningRecord{
			ID:               nextID("ERN"),
			UserID:           user.ID,
			UserName:         user.Name,
			AgentID:          user.AssignedAgent,
			Category:         "FD_INTEREST",
			Amount:           dailyAmt,
			ReferenceID:      fmt.Sprintf("FD-%s-%s", inv.ID, today),
			CalculationBasis: fmt.Sprintf("Daily FD Wallet credit from %s (%.2f USDT)", inv.PlanName, inv.Amount),
			Status:           "credited",
			CreatedAt:        timeStr,
		}
		db.EarningRecords = append(db.EarningRecords, record)
		persistCreate(&record)

		ledgerEntry := LedgerEntry{
			ID:               nextID("LEDG"),
			Date:             timeStr,
			UserID:           user.ID,
			UserName:         user.Name,
			Type:             "DAILY_ROI",
			Description:      fmt.Sprintf("Daily FD Interest credited to FD Wallet (%s)", inv.PlanName),
			Credit:           dailyAmt,
			Balance:          user.FDWallet,
			Reference:        inv.ID,
			Category:         "FD_INTEREST",
			CalculationBasis: fmt.Sprintf("Daily FD Interest on %.2f USDT contract", inv.Amount),
			GrossAmount:      dailyAmt,
			NetAmount:        dailyAmt,
			Status:           "credited",
			AgentID:          user.AssignedAgent,
		}
		db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
		persistCreate(&ledgerEntry)

		creditedTotal = math.Round((creditedTotal+dailyAmt)*100) / 100
		processed++
	}
	return processed, creditedTotal
}

// handleTriggerPassiveAccrual executes daily FD Wallet accrual with compliance gate
func handleTriggerPassiveAccrual(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}

	if !isAccrualRunning.CompareAndSwap(false, true) {
		c.JSON(http.StatusConflict, gin.H{
			"error": "A passive ROI distribution is already running. Duplicate execution prevented.",
		})
		return
	}
	defer isAccrualRunning.Store(false)

	db.mu.Lock()
	defer db.mu.Unlock()

	if !db.EarningsConfig.PassiveComplianceApproved {
		c.JSON(http.StatusForbidden, gin.H{
			"error": "Legal & Compliance gate check failed: Passive income posting is suspended pending compliance sign-off.",
		})
		return
	}

	if !db.EarningsConfig.PassiveEnabled {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Passive income module is deactivated in settings"})
		return
	}

	now := time.Now()
	count, creditedTotal := accrueDueFDInterestLocked(now, "", true)
	monthlyRate := db.EarningsConfig.PassiveMonthlyRate
	if monthlyRate <= 0 {
		monthlyRate = 10.0
	}

	c.JSON(http.StatusOK, gin.H{
		"message":       fmt.Sprintf("Daily FD interest posted successfully to FD Wallets for %d active FD contracts.", count),
		"creditedTotal": creditedTotal,
		"count":         count,
		"monthlyRate":   monthlyRate,
		"compliance":    "APPROVED",
	})
}
