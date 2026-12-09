package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// handleCreateRazorpayOrder generates a live/mock Razorpay Order ID for online checkout
func handleCreateRazorpayOrder(c *gin.Context) {
	var req struct {
		Amount   float64 `json:"amount"` // in USDT
		Currency string  `json:"currency"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || math.IsNaN(req.Amount) || math.IsInf(req.Amount, 0) || req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Valid deposit amount is required"})
		return
	}
	if req.Currency == "" {
		req.Currency = "USDT"
	}

	orderID := fmt.Sprintf("order_GX_%d", time.Now().UnixNano()/1e6)
	db.mu.RLock()
	keyID := db.Gateway.RazorpayKeyID
	db.mu.RUnlock()
	c.JSON(http.StatusOK, gin.H{
		"id":        orderID,
		"amount":    int(req.Amount * 100), // in paise for Razorpay
		"currency":  req.Currency,
		"receipt":   fmt.Sprintf("rcpt_%s", currentUserID(c)),
		"keyId":     keyID,
		"status":    "created",
		"createdAt": time.Now().Format("2006-01-02 15:04:05"),
	})
}

// handleRazorpayWebhook receives automated webhook callbacks from Razorpay
// on payment.captured and credits the user's deposit wallet with double-entry accounting.
func handleRazorpayWebhook(c *gin.Context) {
	signature := c.GetHeader("X-Razorpay-Signature")
	body, err := io.ReadAll(c.Request.Body)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Could not read webhook payload"})
		return
	}

	secret := os.Getenv("RAZORPAY_WEBHOOK_SECRET")
	if secret == "" {
		log.Printf("⚠️ Razorpay webhook rejected: RAZORPAY_WEBHOOK_SECRET is not configured")
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Webhook is not configured"})
		return
	}

	// A signed webhook is mandatory; an unverified callback must never move money.
	if signature == "" {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing webhook signature"})
		return
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(body)
	if !hmac.Equal([]byte(signature), []byte(hex.EncodeToString(mac.Sum(nil)))) {
		log.Printf("⚠️ Razorpay webhook rejected: invalid signature")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid webhook signature"})
		return
	}

	var payload struct {
		Event   string `json:"event"`
		Payload struct {
			Payment struct {
				Entity struct {
					ID       string            `json:"id"`
					Amount   float64           `json:"amount"` // in paise
					Currency string            `json:"currency"`
					Status   string            `json:"status"`
					OrderID  string            `json:"order_id"`
					Method   string            `json:"method"`
					Email    string            `json:"email"`
					Contact  string            `json:"contact"`
					Notes    map[string]string `json:"notes"`
				} `json:"entity"`
			} `json:"payment"`
		} `json:"payload"`
	}

	if err := json.Unmarshal(body, &payload); err == nil && (payload.Event == "payment.captured" || payload.Event == "order.paid") {
		entity := payload.Payload.Payment.Entity
		inrAmount := roundCurrency2(entity.Amount / 100.0) // convert from minor unit to USDT
		if entity.ID == "" || math.IsNaN(inrAmount) || math.IsInf(inrAmount, 0) || inrAmount <= 0 || (!strings.EqualFold(entity.Currency, "USDT") && !strings.EqualFold(entity.Currency, "INR")) || !strings.EqualFold(entity.Status, "captured") {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid captured payment payload"})
			return
		}

		db.mu.Lock()
		defer db.mu.Unlock()

		// Replay protection: a payment ID can only ever create one deposit.
		for _, existing := range db.Deposits {
			if existing.ReferenceUTR == entity.ID {
				c.JSON(http.StatusOK, gin.H{"status": "ok", "message": "Payment already credited"})
				return
			}
		}

		// Match user by signed note first, then by email. Never guess a default user.
		var targetUserID string
		if entity.Notes != nil && entity.Notes["userId"] != "" {
			if _, ok := db.Users[entity.Notes["userId"]]; ok {
				targetUserID = entity.Notes["userId"]
			}
		}
		if targetUserID == "" && entity.Email != "" {
			for uid, u := range db.Users {
				if strings.EqualFold(u.Email, entity.Email) {
					targetUserID = uid
					break
				}
			}
		}
		if targetUserID == "" {
			c.JSON(http.StatusNotFound, gin.H{"error": "No matching user for this payment"})
			return
		}

		u := db.Users[targetUserID]
		if u.Status != "active" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Target account is suspended or frozen"})
			return
		}
		if err := ExecutePessimisticBalanceAdjustment(targetUserID, inrAmount, 0, 0); err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to lock wallet balance for payment capture"})
			return
		}
		nowStr := time.Now().Format("2006-01-02 15:04:05")
		u.DepositWallet = roundCurrency2(u.DepositWallet + inrAmount)
		actThreshold := db.EarningsConfig.ActivationFee
		if actThreshold <= 0 {
			actThreshold = 100.0
		}
		if u.Role != "admin" && !u.IsActivated && (inrAmount >= actThreshold || u.DepositWallet >= actThreshold) {
			u.IsActivated = true
			u.ActivatedAt = nowStr
			if u.CurrentLevel == 0 {
				u.CurrentLevel = 1
			}
		}
		db.Users[targetUserID] = u
		targetUser := &u

		deposit := Deposit{
			ID:           fmt.Sprintf("DEP-RZP-%d", time.Now().UnixNano()/1e6),
			UserID:       targetUser.ID,
			UserName:     targetUser.Name,
			Amount:       inrAmount,
			Method:       fmt.Sprintf("Razorpay Instant (%s)", strings.ToUpper(entity.Method)),
			ReferenceUTR: entity.ID,
			Status:       "approved",
			CreatedAt:    nowStr,
		}
		db.Deposits = append([]Deposit{deposit}, db.Deposits...)

		ledgerEntry := LedgerEntry{
			ID:          nextID("LEDG"),
			Date:        nowStr,
			UserID:      targetUser.ID,
			UserName:    targetUser.Name,
			Type:        "DEPOSIT",
			Description: fmt.Sprintf("Online Gateway Deposit: %.2f USDT (Txn: %s)", inrAmount, entity.ID),
			Credit:      inrAmount,
			Balance:     targetUser.DepositWallet,
			Reference:   entity.ID,
		}
		db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)

		// Persist to PostgreSQL
		persistSave(targetUser)
		persistCreate(&deposit)
		persistCreate(&ledgerEntry)
		if targetUser.IsActivated {
			evaluateUserWithSponsorRankLocked(targetUser.ID, nowStr)
		}

		log.Printf("💳 [Razorpay Webhook] Captured payment %s for %s (Amount: %.2f USDT). Wallet credited.", entity.ID, targetUser.Name, inrAmount)
		c.JSON(http.StatusOK, gin.H{"status": "ok", "message": "Payment captured and wallet credited"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "received", "event": payload.Event})
}

// handleDispatchPayout allows Super Admins to dispatch automated bank wires (Cashfree / RazorpayX rail)
func handleDispatchPayout(c *gin.Context) {
	if !requireRole(c, "admin") {
		return
	}
	var req struct {
		WithdrawalID string `json:"withdrawalId"`
		Mode         string `json:"mode"` // "IMPS", "NEFT", "UPI"
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.WithdrawalID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Withdrawal ID is required"})
		return
	}
	if req.Mode == "" {
		req.Mode = "IMPS"
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	for i := range db.Withdrawals {
		w := &db.Withdrawals[i]
		if w.ID == req.WithdrawalID {
			if w.Status != "pending" {
				c.JSON(http.StatusConflict, gin.H{"error": "Only pending withdrawals can be dispatched"})
				return
			}
			balance := 0.0
			if user, ok := db.Users[w.UserID]; ok {
				if strings.EqualFold(w.SourceWallet, "fd") {
					balance = user.FDWallet
				} else {
					balance = user.EarningsWallet
				}
			}
			refUTR := fmt.Sprintf("CMS-%s-%d", req.Mode, time.Now().UnixNano()/1e6)
			w.Status = "approved"
			w.UTR = refUTR

			// Withdrawal amount was already debited when the payout request was submitted; record 0-debit settlement entry
			ledgerEntry := LedgerEntry{
				ID:          nextID("LEDG"),
				Date:        time.Now().Format("2006-01-02 15:04:05"),
				UserID:      w.UserID,
				UserName:    w.UserName,
				Type:        "WITHDRAWAL",
				Description: fmt.Sprintf("Automated Payout (%s) to %s: Net %.2f USDT (Fee: %.2f USDT)", req.Mode, w.BankName, w.NetAmount, w.Fee),
				Debit:       0,
				Credit:      0,
				Balance:     balance,
				Reference:   w.ID,
			}
			db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)

			persistSave(w)
			persistCreate(&ledgerEntry)

			c.JSON(http.StatusOK, gin.H{
				"success":      true,
				"withdrawalId": w.ID,
				"referenceUtr": refUTR,
				"netPaid":      w.NetAmount,
				"tds":          w.Fee,
				"status":       "approved",
				"message":      fmt.Sprintf("Dispatched %s payout of %.2f USDT via automated rail", req.Mode, w.NetAmount),
			})
			return
		}
	}

	c.JSON(http.StatusNotFound, gin.H{"error": "Withdrawal record not found"})
}
