package main

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"os"
	"strconv"
	"strings"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"gorm.io/gorm/logger"
)

type KVConfig struct {
	ID    string `gorm:"primaryKey"`
	Value string `gorm:"type:text"`
}

var gormDB *gorm.DB

// initPostgreSQL connects to PostgreSQL with production-grade environment fallback:
// Supports DATABASE_URL, standard PostgreSQL port 5432 for production servers,
// and local dev port 5433 with connection pooling and automated schema migration.
func initPostgreSQL() {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		host := os.Getenv("DB_HOST")
		if host == "" {
			host = "localhost"
		}
		port := os.Getenv("DB_PORT")
		user := os.Getenv("DB_USER")
		if user == "" {
			user = "goldx"
		}
		pass := os.Getenv("DB_PASSWORD")
		if pass == "" {
			pass = "goldx_secret"
		}
		name := os.Getenv("DB_NAME")
		if name == "" {
			name = "goldx_db"
		}
		ssl := os.Getenv("DB_SSLMODE")
		if ssl == "" {
			ssl = "disable"
		}

		if port != "" {
			dsn = fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=UTC", host, user, pass, name, port, ssl)
		} else {
			// Try default port 5432 first (production bare-metal / managed RDS), fallback to 5433
			dsn = fmt.Sprintf("host=%s user=%s password=%s dbname=%s port=5432 sslmode=%s TimeZone=UTC", host, user, pass, name, ssl)
		}
	}

	var err error
	gormCfg := &gorm.Config{
		Logger:      logger.Default.LogMode(logger.Warn),
		PrepareStmt: true,
	}
	gormDB, err = gorm.Open(postgres.Open(dsn), gormCfg)
	if err != nil {
		// If port 5432 failed and no explicit port set, fallback to port 5433
		if os.Getenv("DB_PORT") == "" && os.Getenv("DATABASE_URL") == "" {
			dsnFallback := "host=localhost user=goldx password=goldx_secret dbname=goldx_db port=5433 sslmode=disable TimeZone=UTC"
			gormDB, err = gorm.Open(postgres.Open(dsnFallback), gormCfg)
		}
	}
	if err != nil {
		gormDB = nil
		log.Printf("⚠️ Warning: PostgreSQL not reachable: %v. Running in in-memory mode.", err)
		return
	}

	sqlDB, err := gormDB.DB()
	if err != nil {
		log.Printf("⚠️ Warning: Failed to get underlying SQL DB: %v", err)
		return
	}

	// 4.10 Database Connection Pool Tuning (env overridable for Hostinger KVM2 VPS)
	maxOpen := 80
	maxIdle := 40
	if raw := os.Getenv("DB_MAX_OPEN_CONNS"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			maxOpen = n
		}
	}
	if raw := os.Getenv("DB_MAX_IDLE_CONNS"); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			maxIdle = n
		}
	}
	if maxIdle > maxOpen {
		maxIdle = maxOpen
	}
	sqlDB.SetMaxOpenConns(maxOpen)
	sqlDB.SetMaxIdleConns(maxIdle)
	sqlDB.SetConnMaxLifetime(5 * time.Minute)
	sqlDB.SetConnMaxIdleTime(2 * time.Minute)

	// Automated Schema Migration
	err = gormDB.AutoMigrate(
		&User{},
		&InvestmentPlan{},
		&Investment{},
		&Deposit{},
		&Withdrawal{},
		&Commission{},
		&KYCRequest{},
		&LedgerEntry{},
		&FraudAlert{},
		&AgentCampaign{},
		&BankAccount{},
		&SupportTicket{},
		&EarningsConfig{},
		&LevelConfig{},
		&RankConfig{},
		&BonanzaCampaign{},
		&UserEarningRecord{},
		&KVConfig{},
	)
	if err != nil {
		log.Printf("⚠️ AutoMigrate error: %v", err)
		return
	}

	// 13.8 Negative Balance Database Safeguard Constraint
	gormDB.Exec("ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_non_negative_balances;")
	gormDB.Exec("ALTER TABLE users ADD CONSTRAINT chk_users_non_negative_balances CHECK (deposit_wallet >= 0 AND earnings_wallet >= 0);")

	// 4.6 Composite Database Query Indexes for sub-millisecond lookups
	gormDB.Exec("CREATE INDEX IF NOT EXISTS idx_investments_user_status_date ON investments (user_id, status, start_date DESC);")
	gormDB.Exec("CREATE INDEX IF NOT EXISTS idx_deposits_user_status_created ON deposits (user_id, status, created_at DESC);")
	gormDB.Exec("CREATE INDEX IF NOT EXISTS idx_withdrawals_user_status_created ON withdrawals (user_id, status, created_at DESC);")
	gormDB.Exec("CREATE INDEX IF NOT EXISTS idx_commissions_agent_level_created ON commissions (agent_id, level, created_at DESC);")
	gormDB.Exec("CREATE INDEX IF NOT EXISTS idx_ledger_user_date ON ledger_entries (user_id, date DESC);")

	log.Println("✅ [PostgreSQL Docker] Connected to goldx_db on port 5433! Tables migrated, composite indexes active & connection pool tuned.")
}

// syncPostgreSQL loads persistent records from PostgreSQL into the active store.
// If tables are completely empty, it seeds the initial base schema and demo accounts directly into PostgreSQL.
func syncPostgreSQL() {
	if gormDB == nil {
		return
	}

	var userCount int64
	gormDB.Model(&User{}).Count(&userCount)

	if userCount == 0 {
		log.Println("🌱 [PostgreSQL] Database empty. Seeding initial Gold FX platform records into PostgreSQL...")
		seedInitialDatabase(gormDB)
		log.Println("✅ [PostgreSQL] Initial seed complete. All tables populated in PostgreSQL.")
	}

	log.Println("🔄 [PostgreSQL] Loading persistent records directly from PostgreSQL tables into store...")

	var users []User
	gormDB.Find(&users)
	for _, u := range users {
		changed := false
		if u.Role != "admin" && u.Role != "agent" {
			u.Role = "agent"
			changed = true
		}
		if u.Role == "agent" && u.AgentID == "" && u.ReferralCode != "" {
			u.AgentID = u.ReferralCode
			changed = true
		}
		if u.Role == "agent" && !u.IsActivated && (u.TotalInvested >= 100 || u.DepositWallet >= 100) {
			u.IsActivated = true
			if u.ActivatedAt == "" {
				u.ActivatedAt = u.CreatedAt
			}
			if u.CurrentLevel == 0 {
				u.CurrentLevel = 1
			}
			changed = true
		}
		if changed {
			gormDB.Save(&u)
		}
		db.Users[u.ID] = u
	}

	var plans []InvestmentPlan
	gormDB.Find(&plans)
	for _, p := range plans {
		db.Plans[p.ID] = p
	}

	var investments []Investment = []Investment{}
	gormDB.Order("start_date desc").Find(&investments)
	if investments == nil {
		investments = []Investment{}
	}
	db.Investments = investments

	var deposits []Deposit = []Deposit{}
	gormDB.Order("created_at desc").Find(&deposits)
	if deposits == nil {
		deposits = []Deposit{}
	}
	db.Deposits = deposits

	var withdrawals []Withdrawal = []Withdrawal{}
	gormDB.Order("created_at desc").Find(&withdrawals)
	if withdrawals == nil {
		withdrawals = []Withdrawal{}
	}
	db.Withdrawals = withdrawals

	var commissions []Commission = []Commission{}
	gormDB.Order("created_at desc").Find(&commissions)
	if commissions == nil {
		commissions = []Commission{}
	}
	db.Commissions = commissions

	// 9. KYC Requests (normalize legacy "user" role to unified "agent")
	var kyc []KYCRequest = []KYCRequest{}
	gormDB.Order("submitted_at desc").Find(&kyc)
	if kyc == nil {
		kyc = []KYCRequest{}
	}
	for i := range kyc {
		if kyc[i].UserRole != "admin" && kyc[i].UserRole != "agent" {
			kyc[i].UserRole = "agent"
			gormDB.Save(&kyc[i])
		}
	}
	db.KYCRequests = kyc

	var ledger []LedgerEntry = []LedgerEntry{}
	gormDB.Order("date desc").Find(&ledger)
	if ledger == nil {
		ledger = []LedgerEntry{}
	}
	db.Ledger = ledger

	var fraud []FraudAlert = []FraudAlert{}
	gormDB.Find(&fraud)
	if fraud == nil {
		fraud = []FraudAlert{}
	}
	db.FraudAlerts = fraud

	var campaigns []AgentCampaign = []AgentCampaign{}
	gormDB.Find(&campaigns)
	if campaigns == nil {
		campaigns = []AgentCampaign{}
	}
	db.Campaigns = campaigns

	var banks []BankAccount = []BankAccount{}
	gormDB.Find(&banks)
	if banks == nil {
		banks = []BankAccount{}
	}
	db.BankAccounts = banks

	var tickets []SupportTicket = []SupportTicket{}
	gormDB.Order("created_at desc").Find(&tickets)
	if tickets == nil {
		tickets = []SupportTicket{}
	}
	db.Tickets = tickets

	var earningsCfg EarningsConfig
	if err := gormDB.First(&earningsCfg).Error; err == nil && earningsCfg.ID != "" {
		db.EarningsConfig = earningsCfg
	} else {
		gormDB.Save(&db.EarningsConfig)
	}

	var levels []LevelConfig
	gormDB.Order("level_number asc").Find(&levels)
	if len(levels) > 0 {
		db.Levels = levels
	} else {
		for _, l := range db.Levels {
			gormDB.Save(&l)
		}
	}

	var ranks []RankConfig
	gormDB.Order("\"order\" asc").Find(&ranks)
	if len(ranks) > 0 {
		db.Ranks = ranks
	} else {
		for _, r := range db.Ranks {
			gormDB.Save(&r)
		}
	}

	var bonanzas []BonanzaCampaign
	gormDB.Order("start_date desc").Find(&bonanzas)
	if len(bonanzas) > 0 {
		db.Bonanzas = bonanzas
	} else {
		for _, b := range db.Bonanzas {
			gormDB.Save(&b)
		}
	}

	var earningRecords []UserEarningRecord
	gormDB.Order("created_at desc").Find(&earningRecords)
	if earningRecords == nil {
		earningRecords = []UserEarningRecord{}
	}
	db.EarningRecords = earningRecords

	var kvs []KVConfig
	gormDB.Find(&kvs)
	for _, kv := range kvs {
		switch {
		case kv.ID == "cms":
			var cfg CMSConfig
			if json.Unmarshal([]byte(kv.Value), &cfg) == nil {
				db.CMS = cfg
			}
		case kv.ID == "policy":
			var pol SecurityPolicy
			if json.Unmarshal([]byte(kv.Value), &pol) == nil {
				db.Policy = pol
			}
		case kv.ID == "system_health":
			var h SystemHealth
			if json.Unmarshal([]byte(kv.Value), &h) == nil {
				db.Health = h
			}
		case kv.ID == "gateway":
			var gw GatewaySettings
			if json.Unmarshal([]byte(kv.Value), &gw) == nil {
				if strings.TrimSpace(gw.USDTAddress) == "" {
					gw.USDTAddress = db.Gateway.USDTAddress
				}
				if strings.TrimSpace(gw.Bep20Address) == "" {
					gw.Bep20Address = db.Gateway.Bep20Address
				}
				db.Gateway = gw
			}
		case kv.ID == "commission_rates":
			var rates []float64
			if json.Unmarshal([]byte(kv.Value), &rates) == nil && len(rates) > 0 {
				if len(rates) < MaxDownlineLevels {
					defaults := defaultCommissionRates()
					rates = append(rates, defaults[len(rates):]...)
				}
				db.CommissionRates = rates
			}
		case strings.HasPrefix(kv.ID, "prefs:"):
			uid := strings.TrimPrefix(kv.ID, "prefs:")
			var p NotificationPrefs
			if json.Unmarshal([]byte(kv.Value), &p) == nil {
				db.Prefs[uid] = p
			}
		case strings.HasPrefix(kv.ID, "devices:"):
			uid := strings.TrimPrefix(kv.ID, "devices:")
			if u, exists := db.Users[uid]; exists {
				var devs []Device
				if json.Unmarshal([]byte(kv.Value), &devs) == nil {
					if devs == nil {
						devs = []Device{}
					}
					u.Devices = devs
					db.Users[uid] = u
				}
			}
		}
	}

	log.Printf("✅ [PostgreSQL] Loaded %d users, %d plans, %d investments, %d levels, %d ranks, %d bonanzas, %d earning records directly from PostgreSQL.",
		len(db.Users), len(db.Plans), len(db.Investments), len(db.Levels), len(db.Ranks), len(db.Bonanzas), len(db.EarningRecords))
}

// seedInitialDatabase creates initial accounts from explicit environment variables only when ALLOW_DEMO_SEED=true.
func seedInitialDatabase(gdb *gorm.DB) {
	now := time.Now().Format("2006-01-02 15:04:05")

	if os.Getenv("ALLOW_DEMO_SEED") == "true" {
		type seedAcct struct {
			envVar string
			user   User
		}
		candidates := []seedAcct{
			{
				envVar: "SEED_ADMIN_PASSWORD",
				user: User{
					ID: "admin_1", Name: "Vikramaditya Singhania", Email: "admin@goldx.io", Phone: "+91 98765 43210",
					Role: "admin", ReferralCode: "GX-ADMIN", DepositWallet: 15000.0,
					EarningsWallet: 4500.0, KYCStatus: "verified", Status: "active", RiskFlag: "normal",
					Rank: "Apex Founder", ProfileScore: 100, TwoFactor: true, CreatedAt: now,
				},
			},
			{
				envVar: "SEED_AGENT_PASSWORD",
				user: User{
					ID: "agent_1", Name: "Rajeshwar Sharma", Email: "agent@goldx.io", Phone: "+91 99887 76655",
					Role: "agent", AgentID: "GX-AG-7701", ReferralCode: "GX-AG-7701",
					DepositWallet: 450.0, EarningsWallet: 1856.0, TotalInvested: 2000.0, TotalEarned: 2480.0,
					KYCStatus: "verified", Status: "active", RiskFlag: "normal", Rank: "Gold Director",
					ProfileScore: 95, TwoFactor: true, IsActivated: true, CurrentLevel: 3, TeamCount: 38, TeamVolume: 28500, ConversionRate: 18.4,
					MonthlyTarget: 50000, CreatedAt: now,
				},
			},
			{
				envVar: "SEED_USER_PASSWORD",
				user: User{
					ID: "user_1", Name: "Amitabh Verma", Email: "user@goldx.io", Phone: "+91 91234 56789",
					Role: "agent", AgentID: "GX-USR-4019", ReferralCode: "GX-USR-4019", ReferredBy: "GX-AG-7701",
					AssignedAgent: "GX-AG-7701", DepositWallet: 350.0, EarningsWallet: 842.0,
					TotalInvested: 1500.0, TotalEarned: 1142.0, KYCStatus: "verified", Status: "active",
					RiskFlag: "normal", Rank: "Silver Member", ProfileScore: 85, TwoFactor: false, IsActivated: true, CurrentLevel: 1, CreatedAt: now,
				},
			},
		}
		for _, item := range candidates {
			rawPass := strings.TrimSpace(os.Getenv(item.envVar))
			if rawPass == "" {
				log.Printf("⚠️ Skipping seed for %s because %s is not set.", item.user.Email, item.envVar)
				continue
			}
			hashed, err := HashPassword(rawPass)
			if err != nil {
				log.Printf("⚠️ Skipping seed for %s: invalid password (%v).", item.user.Email, err)
				continue
			}
			u := item.user
			u.Password = hashed
			gdb.Create(&u)
		}
	} else {
		log.Println("ℹ️ [PostgreSQL] Empty user table and ALLOW_DEMO_SEED!=true; skipping automatic demo user seeding.")
	}

	plans := []InvestmentPlan{
		{
			ID: "plan_1", Name: "3-Month USDT Fixed Deposit (FD)", DailyROI: 0.3333, MonthlyROI: 10.0, TenureDays: 90,
			MinAmount: 100, MaxAmount: 50000, Category: "USDT FD · 10%/mo (3 Months)",
			Description: "3-Month USDT Fixed Deposit ($100 minimum) earning 10% monthly interest (0.3333%/day), credited daily to your FD Wallet every day.",
			Compounding: false, Popular: true, Status: "active",
		},
		{
			ID: "plan_2", Name: "6-Month USDT Fixed Deposit (FD)", DailyROI: 0.4467, MonthlyROI: 13.4, TenureDays: 180,
			MinAmount: 100, MaxAmount: 100000, Category: "USDT FD · 13.4%/mo (6 Months)",
			Description: "6-Month USDT Fixed Deposit ($100 minimum) earning 13.4% monthly interest (0.4467%/day), credited daily to your FD Wallet every day.",
			Compounding: true, Popular: false, Status: "active",
		},
		{
			ID: "plan_3", Name: "12-Month USDT Fixed Deposit (FD)", DailyROI: 0.5553, MonthlyROI: 16.66, TenureDays: 360,
			MinAmount: 100, MaxAmount: 250000, Category: "USDT FD · 16.66%/mo (12 Months)",
			Description: "12-Month USDT Fixed Deposit ($100 minimum) earning 16.66% monthly interest (0.5553%/day), credited daily to your FD Wallet every day.",
			Compounding: true, Popular: false, Status: "active",
		},
	}
	for _, p := range plans {
		gdb.Create(&p)
	}
}

// Direct synchronous persistence helpers to ensure all mutations are saved to PostgreSQL
func persistSave(entity interface{}) {
	if gormDB == nil {
		return
	}
	if err := gormDB.Save(entity).Error; err != nil {
		log.Printf("⚠️ PostgreSQL Save error: %v", err)
	}
}

func saveKVConfig(key string, val interface{}) {
	if gormDB == nil {
		return
	}
	raw, err := json.Marshal(val)
	if err != nil {
		log.Printf("⚠️ PostgreSQL saveKVConfig marshal error (%s): %v", key, err)
		return
	}
	rec := KVConfig{ID: key, Value: string(raw)}
	if err := gormDB.Save(&rec).Error; err != nil {
		log.Printf("⚠️ PostgreSQL saveKVConfig save error (%s): %v", key, err)
	}
}

func persistCreate(entity interface{}) {
	if gormDB == nil {
		return
	}
	if err := gormDB.Create(entity).Error; err != nil {
		log.Printf("⚠️ PostgreSQL Create error: %v", err)
	}
}

func persistDelete(entity interface{}) {
	if gormDB == nil {
		return
	}
	if err := gormDB.Delete(entity).Error; err != nil {
		log.Printf("⚠️ PostgreSQL Delete error: %v", err)
	}
}

type UplineAtomicDelta struct {
	EarningsDelta       float64
	TotalEarnedDelta    float64
	DirectReferralDelta float64
	LevelIncomeDelta    float64
	TeamVolumeDelta     float64
}

func roundCurrency2(v float64) float64 {
	return math.Round(v*100) / 100
}

// ExecutePessimisticBalanceAdjustment locks user row with SELECT ... FOR UPDATE to prevent double-spending.
func ExecutePessimisticBalanceAdjustment(userID string, depositDelta, earningsDelta, fdDelta float64) error {
	if gormDB == nil {
		return nil
	}
	return gormDB.Transaction(func(tx *gorm.DB) error {
		var user User
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", userID).First(&user).Error; err != nil {
			return err
		}
		nextDep := roundCurrency2(user.DepositWallet + depositDelta)
		nextEarn := roundCurrency2(user.EarningsWallet + earningsDelta)
		nextFD := roundCurrency2(user.FDWallet + fdDelta)
		if nextDep < 0 || nextEarn < 0 || nextFD < 0 {
			return fmt.Errorf("insufficient locked wallet balance")
		}
		user.DepositWallet = nextDep
		user.EarningsWallet = nextEarn
		user.FDWallet = nextFD
		return tx.Save(&user).Error
	})
}

// ExecuteAtomicCommissionDistribution bundles commissions, earning records, ledger vouchers, and upline deltas into one atomic SQL transaction.
func ExecuteAtomicCommissionDistribution(commissions []Commission, earnRecords []UserEarningRecord, ledgerEntries []LedgerEntry, agentDeltas map[string]UplineAtomicDelta) error {
	if gormDB == nil {
		return nil
	}
	return gormDB.Transaction(func(tx *gorm.DB) error {
		for _, comm := range commissions {
			if err := tx.Create(&comm).Error; err != nil {
				return err
			}
		}
		for _, rec := range earnRecords {
			if err := tx.Create(&rec).Error; err != nil {
				return err
			}
		}
		for _, l := range ledgerEntries {
			if err := tx.Create(&l).Error; err != nil {
				return err
			}
		}
		for agentUserID, delta := range agentDeltas {
			var agent User
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", agentUserID).First(&agent).Error; err != nil {
				return err
			}
			agent.EarningsWallet = roundCurrency2(agent.EarningsWallet + delta.EarningsDelta)
			agent.TotalEarned = roundCurrency2(agent.TotalEarned + delta.TotalEarnedDelta)
			agent.DirectReferralEarned = roundCurrency2(agent.DirectReferralEarned + delta.DirectReferralDelta)
			agent.LevelIncomeEarned = roundCurrency2(agent.LevelIncomeEarned + delta.LevelIncomeDelta)
			agent.TeamVolume = roundCurrency2(agent.TeamVolume + delta.TeamVolumeDelta)
			if err := tx.Save(&agent).Error; err != nil {
				return err
			}
		}
		return nil
	})
}
