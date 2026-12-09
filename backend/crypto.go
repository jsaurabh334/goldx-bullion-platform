package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/sha512"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"math/big"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

// ============================================================
// USDT TRC-20 (TRON) & BEP-20 (BNB Smart Chain) payment engine
//
// Two collection models are supported, selectable at runtime through the
// admin Gateway settings (cryptoPaymentMode):
//
//   manual  - existing behaviour: user pastes a TxHash / UTR, admin approves
//   onchain - the backend verifies the TxHash directly against the chain
//   gateway - a hosted processor (NOWPayments) issues a deposit address and
//             credits the wallet through a signed IPN callback
//
// The platform deposit address and the payment model are configured by the
// admin, so no wallet private keys ever need to live in this codebase.
// ============================================================

const (
	// TRON mainnet USDT TRC-20 contract (hex form of
	// TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t).
	usdtTRC20ContractHex = "41a614f803b6fd780986a42c78ec9c7f77e6ded13c"
	// BNB Smart Chain USDT (Binance-Peg BSC-USD) contract.
	usdtBEP20Contract = "0x55d398326f99059ff775485246999027b3197955"
	// keccak256("Transfer(address,address,uint256)")
	erc20TransferTopic = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef"

	tronGridBaseURL = "https://api.trongrid.io"
	defaultBscRPC   = "https://bsc-dataseed.binance.org"
	nowPaymentsAPI  = "https://api.nowpayments.io/v1"
)

var cryptoHTTPClient = &http.Client{Timeout: 25 * time.Second}

// CryptoVerifyError distinguishes a transaction that is merely awaiting
// confirmations (Pending) from one that is fundamentally invalid.
type CryptoVerifyError struct {
	Pending       bool
	Message       string
	Confirmations int
	Required      int
}

func (e *CryptoVerifyError) Error() string { return e.Message }

// VerifiedCryptoPayment is the result of a successful on-chain check.
type VerifiedCryptoPayment struct {
	Network       string
	TxHash        string
	Amount        float64
	FromAddress   string
	ToAddress     string
	Confirmations int
	BlockNumber   int64
}

// ============================================================
// Shared helpers
// ============================================================

func normalizeCryptoNetwork(network string) string {
	switch strings.ToUpper(strings.ReplaceAll(strings.TrimSpace(network), "-", "")) {
	case "TRC20", "TRON", "TRX":
		return "TRC20"
	case "BEP20", "BSC", "BNB", "BINANCE":
		return "BEP20"
	}
	return ""
}

func isValidEVMAddress(addr string) bool {
	addr = strings.TrimSpace(addr)
	if len(addr) != 42 || !strings.HasPrefix(strings.ToLower(addr), "0x") {
		return false
	}
	_, err := hex.DecodeString(addr[2:])
	return err == nil
}

func isHexString(s string) bool {
	if s == "" {
		return false
	}
	for _, r := range s {
		if !((r >= '0' && r <= '9') || (r >= 'a' && r <= 'f') || (r >= 'A' && r <= 'F')) {
			return false
		}
	}
	return true
}

// last40 returns the final 40 hex characters of a value, which is the bare
// 20-byte address regardless of a 0x prefix or an ABI 32-byte padding.
func last40(s string) string {
	s = strings.TrimPrefix(strings.TrimSpace(strings.ToLower(s)), "0x")
	if len(s) > 40 {
		return s[len(s)-40:]
	}
	return s
}

func hexUnitsToFloat(value string, decimals int) float64 {
	h := strings.TrimPrefix(strings.TrimSpace(value), "0x")
	if h == "" {
		return 0
	}
	n, ok := new(big.Int).SetString(h, 16)
	if !ok {
		return 0
	}
	f := new(big.Float).SetInt(n)
	pow := new(big.Int).Exp(big.NewInt(10), big.NewInt(int64(decimals)), nil)
	f.Quo(f, new(big.Float).SetInt(pow))
	v, _ := f.Float64()
	return math.Round(v*1e8) / 1e8
}

func cryptoHexToInt64(s string) int64 {
	s = strings.TrimPrefix(strings.TrimSpace(s), "0x")
	if s == "" {
		return 0
	}
	n, ok := new(big.Int).SetString(s, 16)
	if !ok || !n.IsInt64() {
		return 0
	}
	return n.Int64()
}

const base58Alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"

func base58DecodeString(s string) ([]byte, error) {
	n := new(big.Int)
	radix := big.NewInt(58)
	for _, r := range s {
		idx := strings.IndexRune(base58Alphabet, r)
		if idx < 0 {
			return nil, fmt.Errorf("invalid base58 character %q", r)
		}
		n.Mul(n, radix)
		n.Add(n, big.NewInt(int64(idx)))
	}
	decoded := n.Bytes()
	leadingZeros := 0
	for leadingZeros < len(s) && s[leadingZeros] == '1' {
		leadingZeros++
	}
	out := make([]byte, leadingZeros+len(decoded))
	copy(out[leadingZeros:], decoded)
	return out, nil
}

// tronAddressToHex converts a base58check TRON address to its 42-character
// hex form prefixed with 0x41, verifying the double-SHA256 checksum.
func tronAddressToHex(addr string) (string, error) {
	addr = strings.TrimSpace(addr)
	raw, err := base58DecodeString(addr)
	if err != nil {
		return "", err
	}
	if len(raw) != 25 {
		return "", fmt.Errorf("unexpected TRON address length")
	}
	payload := raw[:21]
	checksum := raw[21:]
	first := sha256.Sum256(payload)
	second := sha256.Sum256(first[:])
	if !bytes.Equal(checksum, second[:4]) {
		return "", fmt.Errorf("TRON address checksum mismatch")
	}
	if payload[0] != 0x41 {
		return "", fmt.Errorf("not a TRON mainnet address")
	}
	return hex.EncodeToString(payload), nil
}

func asFloat(v interface{}) float64 {
	switch t := v.(type) {
	case float64:
		return t
	case float32:
		return float64(t)
	case int:
		return float64(t)
	case int64:
		return float64(t)
	case json.Number:
		f, _ := t.Float64()
		return f
	case string:
		f, _ := strconv.ParseFloat(strings.TrimSpace(t), 64)
		return f
	}
	return 0
}

func asString(v interface{}) string {
	switch t := v.(type) {
	case string:
		return t
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64)
	case json.Number:
		return t.String()
	}
	return ""
}

// applyDepositCreditLocked credits a wallet and applies the activation rule.
// Caller must hold db.mu.
func applyDepositCreditLocked(user *User, amount float64, nowStr string) {
	user.DepositWallet = math.Round((user.DepositWallet+amount)*100) / 100
	activationFee := db.EarningsConfig.ActivationFee
	if activationFee <= 0 {
		activationFee = 100.0
	}
	if user.Role != "admin" && !user.IsActivated && (amount >= activationFee || user.DepositWallet >= activationFee) {
		user.IsActivated = true
		if user.ActivatedAt == "" {
			user.ActivatedAt = nowStr
		}
		if user.CurrentLevel == 0 {
			user.CurrentLevel = 1
		}
	}
}

func depositTxAlreadyCredited(txHash string) bool {
	target := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(txHash)), "0x")
	for _, d := range db.Deposits {
		ref := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(d.ReferenceUTR)), "0x")
		if ref == target {
			return true
		}
	}
	return false
}

// ============================================================
// TRON (TRC-20) verification
// ============================================================

type tronTxInfo struct {
	ID          string `json:"id"`
	BlockNumber int64  `json:"blockNumber"`
	Receipt     struct {
		Result string `json:"result"`
	} `json:"receipt"`
	Log []struct {
		Address string   `json:"address"`
		Topics  []string `json:"topics"`
		Data    string   `json:"data"`
	} `json:"log"`
}

type tronNowBlock struct {
	BlockHeader struct {
		RawData struct {
			Number int64 `json:"number"`
		} `json:"raw_data"`
	} `json:"block_header"`
}

func tronCall(path string, payload interface{}, apiKey string, out interface{}) error {
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequest(http.MethodPost, tronGridBaseURL+path, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if strings.TrimSpace(apiKey) != "" {
		req.Header.Set("TRON-PRO-API-KEY", apiKey)
	}
	resp, err := cryptoHTTPClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("trongrid returned HTTP %d", resp.StatusCode)
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("invalid trongrid response: %w", err)
	}
	return nil
}

func verifyTRC20Deposit(txHash, depositAddress string, requiredConfirmations int, apiKey string) (*VerifiedCryptoPayment, error) {
	depositHex, err := tronAddressToHex(depositAddress)
	if err != nil {
		return nil, &CryptoVerifyError{Message: "The configured TRC-20 deposit address is invalid: " + err.Error()}
	}
	if requiredConfirmations <= 0 {
		requiredConfirmations = 19
	}

	var info tronTxInfo
	if err := tronCall("/wallet/gettransactioninfobyid", map[string]string{"value": txHash}, apiKey, &info); err != nil {
		return nil, err
	}
	if strings.TrimSpace(info.ID) == "" {
		return nil, &CryptoVerifyError{Message: "Transaction not found on TRON yet. If you just sent it, wait a moment and try again."}
	}
	if info.Receipt.Result != "" && !strings.EqualFold(info.Receipt.Result, "SUCCESS") {
		return nil, &CryptoVerifyError{Message: "This TRON transaction did not succeed on-chain."}
	}

	var block tronNowBlock
	if err := tronCall("/wallet/getnowblock", map[string]interface{}{}, apiKey, &block); err != nil {
		return nil, err
	}
	current := block.BlockHeader.RawData.Number
	confirmations := int64(0)
	if info.BlockNumber > 0 {
		confirmations = current - info.BlockNumber + 1
	}
	if info.BlockNumber == 0 || confirmations < int64(requiredConfirmations) {
		if confirmations < 0 {
			confirmations = 0
		}
		return nil, &CryptoVerifyError{
			Pending:       true,
			Message:       fmt.Sprintf("Waiting for TRON confirmations (%d/%d). Please retry shortly.", confirmations, requiredConfirmations),
			Confirmations: int(confirmations),
			Required:      requiredConfirmations,
		}
	}

	total := 0.0
	from := ""
	target := last40(depositHex)
	for _, lg := range info.Log {
		if last40(lg.Address) != last40(usdtTRC20ContractHex) {
			continue
		}
		if len(lg.Topics) < 3 || !strings.EqualFold(lg.Topics[0], erc20TransferTopic) {
			continue
		}
		if last40(lg.Topics[2]) != target {
			continue
		}
		total += hexUnitsToFloat(lg.Data, 6) // TRC-20 USDT uses 6 decimals
		from = "0x" + last40(lg.Topics[1])
	}
	total = math.Round(total*1e6) / 1e6
	if total <= 0 {
		return nil, &CryptoVerifyError{Message: "No USDT TRC-20 transfer to the configured deposit address was found in this transaction."}
	}
	return &VerifiedCryptoPayment{
		Network:       "TRC20",
		TxHash:        txHash,
		Amount:        total,
		FromAddress:   from,
		ToAddress:     depositAddress,
		Confirmations: int(confirmations),
		BlockNumber:   info.BlockNumber,
	}, nil
}

// ============================================================
// BNB Smart Chain (BEP-20) verification
// ============================================================

type bscRPCResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      int             `json:"id"`
	Result  json.RawMessage `json:"result"`
	Error   *struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}

type bscReceipt struct {
	TransactionHash string `json:"transactionHash"`
	BlockNumber     string `json:"blockNumber"`
	Status          string `json:"status"`
	Logs            []struct {
		Address string   `json:"address"`
		Topics  []string `json:"topics"`
		Data    string   `json:"data"`
	} `json:"logs"`
}

func bscCall(rpcURL, method string, params []interface{}, out interface{}) error {
	if strings.TrimSpace(rpcURL) == "" {
		rpcURL = defaultBscRPC
	}
	reqBody, err := json.Marshal(map[string]interface{}{
		"jsonrpc": "2.0",
		"id":      1,
		"method":  method,
		"params":  params,
	})
	if err != nil {
		return err
	}
	resp, err := cryptoHTTPClient.Post(rpcURL, "application/json", bytes.NewReader(reqBody))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("bsc rpc returned HTTP %d", resp.StatusCode)
	}
	var rpcResp bscRPCResponse
	if err := json.Unmarshal(raw, &rpcResp); err != nil {
		return fmt.Errorf("invalid bsc rpc response: %w", err)
	}
	if rpcResp.Error != nil {
		return fmt.Errorf("bsc rpc error: %s", rpcResp.Error.Message)
	}
	if len(rpcResp.Result) == 0 {
		return fmt.Errorf("empty bsc rpc result")
	}
	return json.Unmarshal(rpcResp.Result, out)
}

func verifyBEP20Deposit(txHash, depositAddress string, requiredConfirmations int, rpcURL string) (*VerifiedCryptoPayment, error) {
	if !isValidEVMAddress(depositAddress) {
		return nil, &CryptoVerifyError{Message: "The configured BEP-20 deposit address is invalid."}
	}
	if requiredConfirmations <= 0 {
		requiredConfirmations = 3
	}
	target := strings.ToLower(strings.TrimSpace(depositAddress))

	var receipt bscReceipt
	if err := bscCall(rpcURL, "eth_getTransactionReceipt", []interface{}{txHash}, &receipt); err != nil {
		return nil, err
	}
	if strings.TrimSpace(receipt.TransactionHash) == "" {
		return nil, &CryptoVerifyError{Message: "Transaction not found on BNB Smart Chain yet. If you just sent it, wait a moment and try again."}
	}
	if strings.ToLower(strings.TrimSpace(receipt.Status)) != "0x1" {
		return nil, &CryptoVerifyError{Message: "This BEP-20 transaction reverted or failed on-chain."}
	}

	blockNumber := cryptoHexToInt64(receipt.BlockNumber)
	var latestHex string
	if err := bscCall(rpcURL, "eth_blockNumber", []interface{}{}, &latestHex); err != nil {
		return nil, err
	}
	latest := cryptoHexToInt64(latestHex)
	confirmations := int64(0)
	if blockNumber > 0 {
		confirmations = latest - blockNumber + 1
	}
	if blockNumber == 0 || confirmations < int64(requiredConfirmations) {
		if confirmations < 0 {
			confirmations = 0
		}
		return nil, &CryptoVerifyError{
			Pending:       true,
			Message:       fmt.Sprintf("Waiting for BNB Smart Chain confirmations (%d/%d). Please retry shortly.", confirmations, requiredConfirmations),
			Confirmations: int(confirmations),
			Required:      requiredConfirmations,
		}
	}

	total := 0.0
	from := ""
	for _, lg := range receipt.Logs {
		if !strings.EqualFold(lg.Address, usdtBEP20Contract) {
			continue
		}
		if len(lg.Topics) < 3 || !strings.EqualFold(lg.Topics[0], erc20TransferTopic) {
			continue
		}
		if "0x"+last40(lg.Topics[2]) != target {
			continue
		}
		total += hexUnitsToFloat(lg.Data, 18) // BEP-20 USDT uses 18 decimals
		from = "0x" + last40(lg.Topics[1])
	}
	total = math.Round(total*1e6) / 1e6
	if total <= 0 {
		return nil, &CryptoVerifyError{Message: "No USDT BEP-20 transfer to the configured deposit address was found in this transaction."}
	}
	return &VerifiedCryptoPayment{
		Network:       "BEP20",
		TxHash:        txHash,
		Amount:        total,
		FromAddress:   from,
		ToAddress:     depositAddress,
		Confirmations: int(confirmations),
		BlockNumber:   blockNumber,
	}, nil
}

// ============================================================
// Handler: verify an on-chain deposit and credit the wallet
// ============================================================

func handleVerifyCryptoDeposit(c *gin.Context) {
	if !checkAndRecordIdempotency(c) {
		return
	}
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only member accounts can submit crypto deposits"})
		return
	}

	var req struct {
		Network string `json:"network"`
		TxHash  string `json:"txHash"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A network and transaction hash are required"})
		return
	}

	network := normalizeCryptoNetwork(req.Network)
	if network == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Network must be TRC20 or BEP20"})
		return
	}
	cleanHash := strings.TrimPrefix(strings.ToLower(strings.TrimSpace(req.TxHash)), "0x")
	if len(cleanHash) != 64 || !isHexString(cleanHash) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid transaction hash. It must be 64 hexadecimal characters."})
		return
	}

	db.mu.RLock()
	gw := db.Gateway
	db.mu.RUnlock()

	if !gw.CryptoEnabled {
		c.JSON(http.StatusForbidden, gin.H{"error": "Crypto deposits are currently disabled"})
		return
	}
	mode := strings.ToLower(strings.TrimSpace(gw.CryptoPaymentMode))
	if mode == "" {
		mode = "manual"
	}
	if mode != "onchain" {
		c.JSON(http.StatusConflict, gin.H{"error": "On-chain verification is not enabled. The platform is currently using the '" + mode + "' crypto mode."})
		return
	}

	depositAddress := ""
	required := 0
	if network == "TRC20" {
		depositAddress = strings.TrimSpace(gw.USDTAddress)
		required = gw.Trc20Confirmations
	} else {
		depositAddress = strings.TrimSpace(gw.Bep20Address)
		required = gw.Bep20Confirmations
	}
	if depositAddress == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "The " + network + " deposit address has not been configured by the administrator yet"})
		return
	}

	db.mu.RLock()
	already := depositTxAlreadyCredited(cleanHash)
	db.mu.RUnlock()
	if already {
		c.JSON(http.StatusConflict, gin.H{"error": "This transaction has already been credited to a wallet"})
		return
	}

	var payment *VerifiedCryptoPayment
	var err error
	if network == "TRC20" {
		payment, err = verifyTRC20Deposit(cleanHash, depositAddress, required, gw.TronGridAPIKey)
	} else {
		payment, err = verifyBEP20Deposit("0x"+cleanHash, depositAddress, required, gw.BscRpcURL)
	}
	if err != nil {
		var verifyErr *CryptoVerifyError
		if errors.As(err, &verifyErr) {
			status := http.StatusUnprocessableEntity
			if verifyErr.Pending {
				status = http.StatusConflict
			}
			c.JSON(status, gin.H{
				"error":                 verifyErr.Message,
				"pending":               verifyErr.Pending,
				"confirmations":         verifyErr.Confirmations,
				"requiredConfirmations": verifyErr.Required,
			})
			return
		}
		log.Printf("❌ [Crypto] on-chain verification failed for %s %s: %v", network, cleanHash, err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "Unable to reach the blockchain to verify this transaction. Please retry shortly."})
		return
	}

	amount := math.Round(payment.Amount*1e6) / 1e6
	if amount <= 0 {
		c.JSON(http.StatusUnprocessableEntity, gin.H{"error": "The transaction did not contain a positive USDT amount"})
		return
	}

	db.mu.Lock()
	defer db.mu.Unlock()

	// Re-check under the write lock to close the race between verification and credit.
	if depositTxAlreadyCredited(cleanHash) {
		c.JSON(http.StatusConflict, gin.H{"error": "This transaction has already been credited to a wallet"})
		return
	}
	user, ok := db.Users[currentUserID(c)]
	if !ok {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	if user.Status != "active" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Account is frozen or suspended and cannot accept deposits"})
		return
	}

	nowStr := time.Now().Format("2006-01-02 15:04:05")
	deposit := Deposit{
		ID:           nextID("DEP"),
		UserID:       user.ID,
		UserName:     user.Name,
		Amount:       amount,
		Method:       "USDT (" + network + ")",
		ReferenceUTR: payment.TxHash,
		Status:       "approved",
		CreatedAt:    nowStr,
		ReceiptURL:   payment.FromAddress,
	}

	applyDepositCreditLocked(&user, amount, nowStr)
	db.Users[user.ID] = user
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
		Description:      fmt.Sprintf("On-chain USDT %s deposit (Tx: %s, %d confirmations)", network, payment.TxHash, payment.Confirmations),
		Credit:           amount,
		Debit:            0,
		Balance:          user.DepositWallet,
		Reference:        deposit.ID,
		Category:         "DEPOSIT",
		CalculationBasis: "On-chain verified transfer",
		GrossAmount:      amount,
		NetAmount:        amount,
		Status:           "approved",
		AgentID:          user.AssignedAgent,
	}
	db.Deposits = append([]Deposit{deposit}, db.Deposits...)
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&deposit)
	persistCreate(&ledgerEntry)

	LogAuditEvent("CRYPTO_DEPOSIT_VERIFIED", user.ID, user.ID, amount, c.ClientIP(),
		fmt.Sprintf("%s tx %s confirmed with %d confirmations", network, payment.TxHash, payment.Confirmations), "SUCCESS")

	c.JSON(http.StatusOK, gin.H{
		"success":        true,
		"message":        fmt.Sprintf("Verified %.2f USDT on %s and credited your Deposit Wallet.", amount, network),
		"network":        network,
		"txHash":         payment.TxHash,
		"creditedAmount": amount,
		"confirmations":  payment.Confirmations,
		"deposit":        deposit,
		"wallet": gin.H{
			"depositWallet": user.DepositWallet,
			"isActivated":   user.IsActivated,
		},
	})
}

// ============================================================
// Handler: hosted crypto gateway checkout (NOWPayments)
// ============================================================

func resolveNowPaymentsApiKey(gw GatewaySettings) string {
	if k := strings.TrimSpace(gw.NowPaymentsApiKey); k != "" {
		return k
	}
	return strings.TrimSpace(os.Getenv("NOWPAYMENTS_API_KEY"))
}

func resolveNowPaymentsIpnSecret(gw GatewaySettings) string {
	if s := strings.TrimSpace(gw.NowPaymentsIpnSecret); s != "" {
		return s
	}
	return strings.TrimSpace(os.Getenv("NOWPAYMENTS_IPN_SECRET"))
}

func nowPaymentsCallbackURL(c *gin.Context) string {
	if base := strings.TrimSpace(os.Getenv("PUBLIC_API_BASE_URL")); base != "" {
		return strings.TrimRight(base, "/") + "/api/webhooks/nowpayments"
	}
	scheme := "https"
	if c.Request.TLS == nil {
		scheme = "http"
	}
	if proto := strings.TrimSpace(c.GetHeader("X-Forwarded-Proto")); proto != "" {
		scheme = proto
	}
	host := strings.TrimSpace(c.Request.Host)
	lowerHost := strings.ToLower(host)
	if host == "" || scheme != "https" || strings.HasPrefix(lowerHost, "localhost") || strings.HasPrefix(lowerHost, "127.0.0.1") {
		return ""
	}
	return scheme + "://" + host + "/api/webhooks/nowpayments"
}

func handleCreateCryptoCheckout(c *gin.Context) {
	if c.GetString("role") == "admin" {
		c.JSON(http.StatusForbidden, gin.H{"error": "Only member accounts can create deposit checkouts"})
		return
	}
	var req struct {
		Amount  float64 `json:"amount"`
		Network string  `json:"network"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "A valid amount is required"})
		return
	}
	req.Amount = math.Round(req.Amount*100) / 100
	if math.IsNaN(req.Amount) || math.IsInf(req.Amount, 0) || req.Amount <= 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Deposit amount must be a positive number"})
		return
	}
	if req.Amount > 1000000 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Single deposit limit is 1,000,000 USDT"})
		return
	}
	network := normalizeCryptoNetwork(req.Network)
	if network == "" {
		network = "TRC20"
	}

	db.mu.RLock()
	gw := db.Gateway
	db.mu.RUnlock()

	if !gw.CryptoEnabled {
		c.JSON(http.StatusForbidden, gin.H{"error": "Crypto deposits are currently disabled"})
		return
	}
	mode := strings.ToLower(strings.TrimSpace(gw.CryptoPaymentMode))
	if mode == "" {
		mode = "manual"
	}
	if mode != "gateway" {
		c.JSON(http.StatusConflict, gin.H{"error": "The crypto gateway is not enabled. The platform is currently using the '" + mode + "' crypto mode."})
		return
	}
	provider := strings.ToLower(strings.TrimSpace(gw.CryptoGatewayProvider))
	if provider == "" {
		provider = "nowpayments"
	}
	if provider != "nowpayments" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Unsupported crypto gateway provider: " + provider})
		return
	}
	apiKey := resolveNowPaymentsApiKey(gw)
	if apiKey == "" {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "The crypto gateway API key has not been configured by the administrator"})
		return
	}

	payCurrency := "usdttrc20"
	if network == "BEP20" {
		payCurrency = "usdtbsc"
	}
	depositID := nextID("DEP")
	payload := map[string]interface{}{
		"price_amount":      req.Amount,
		"price_currency":    "usd",
		"pay_currency":      payCurrency,
		"order_id":          depositID,
		"order_description": fmt.Sprintf("GoldFX %s USDT deposit", network),
	}
	if callback := nowPaymentsCallbackURL(c); callback != "" {
		payload["ipn_callback_url"] = callback
	}
	body, _ := json.Marshal(payload)

	httpReq, err := http.NewRequest(http.MethodPost, nowPaymentsAPI+"/payment", bytes.NewReader(body))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Could not build the gateway request"})
		return
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("x-api-key", apiKey)

	resp, err := cryptoHTTPClient.Do(httpReq)
	if err != nil {
		log.Printf("❌ [Crypto Gateway] checkout request failed: %v", err)
		c.JSON(http.StatusBadGateway, gin.H{"error": "Could not reach the crypto payment gateway. Please retry."})
		return
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		log.Printf("❌ [Crypto Gateway] provider returned HTTP %d: %s", resp.StatusCode, string(raw))
		c.JSON(http.StatusBadGateway, gin.H{"error": "The crypto gateway rejected the checkout request. Please contact support."})
		return
	}

	var np map[string]interface{}
	if err := json.Unmarshal(raw, &np); err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "The crypto gateway returned an invalid response"})
		return
	}
	payAddress := asString(np["pay_address"])
	paymentID := asString(np["payment_id"])
	if payAddress == "" || paymentID == "" {
		c.JSON(http.StatusBadGateway, gin.H{"error": "The crypto gateway did not return a deposit address"})
		return
	}

	nowStr := time.Now().Format("2006-01-02 15:04:05")
	db.mu.Lock()
	user, ok := db.Users[currentUserID(c)]
	if !ok {
		db.mu.Unlock()
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}
	deposit := Deposit{
		ID:           depositID,
		UserID:       user.ID,
		UserName:     user.Name,
		Amount:       req.Amount,
		Method:       "USDT (" + network + ") via NOWPayments",
		ReferenceUTR: paymentID,
		Status:       "pending",
		CreatedAt:    nowStr,
	}
	db.Deposits = append([]Deposit{deposit}, db.Deposits...)
	persistCreate(&deposit)
	db.mu.Unlock()

	c.JSON(http.StatusCreated, gin.H{
		"success":       true,
		"depositId":     depositID,
		"paymentId":     paymentID,
		"network":       network,
		"payAddress":    payAddress,
		"payAmount":     asFloat(np["pay_amount"]),
		"payCurrency":   asString(np["pay_currency"]),
		"priceAmount":   asFloat(np["price_amount"]),
		"priceCurrency": asString(np["price_currency"]),
		"status":        asString(np["payment_status"]),
		"expiresAt":     asString(np["expiration_estimate_date"]),
		"deposit":       deposit,
	})
}

// ============================================================
// Handler: NOWPayments IPN webhook
// ============================================================

func canonicalJSONValue(v interface{}) interface{} {
	switch t := v.(type) {
	case map[string]interface{}:
		out := make(map[string]interface{}, len(t))
		for k, val := range t {
			out[k] = canonicalJSONValue(val)
		}
		return out
	case []interface{}:
		out := make([]interface{}, len(t))
		for i, val := range t {
			out[i] = canonicalJSONValue(val)
		}
		return out
	default:
		return v
	}
}

func verifyNowPaymentsSignature(body []byte, secret, provided string) bool {
	provided = strings.ToLower(strings.TrimSpace(provided))
	if secret == "" || provided == "" {
		return false
	}
	var parsed map[string]interface{}
	if err := json.Unmarshal(body, &parsed); err == nil {
		// encoding/json marshals map keys in sorted order, matching the
		// lexicographically-sorted payload NOWPayments signs.
		if canon, err := json.Marshal(canonicalJSONValue(parsed)); err == nil {
			mac := hmac.New(sha512.New, []byte(secret))
			mac.Write(canon)
			if hmac.Equal([]byte(provided), []byte(hex.EncodeToString(mac.Sum(nil)))) {
				return true
			}
		}
	}
	// Fallback: raw-body HMAC, tolerated for providers that sign the body verbatim.
	mac := hmac.New(sha512.New, []byte(secret))
	mac.Write(body)
	return hmac.Equal([]byte(provided), []byte(hex.EncodeToString(mac.Sum(nil))))
}

func handleNowPaymentsWebhook(c *gin.Context) {
	body, err := io.ReadAll(io.LimitReader(c.Request.Body, 2<<20))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Could not read webhook payload"})
		return
	}

	db.mu.RLock()
	gw := db.Gateway
	db.mu.RUnlock()
	secret := resolveNowPaymentsIpnSecret(gw)
	if secret == "" {
		log.Printf("⚠️ NOWPayments webhook rejected: IPN secret is not configured")
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Webhook is not configured"})
		return
	}
	if !verifyNowPaymentsSignature(body, secret, c.GetHeader("x-nowpayments-sig")) {
		log.Printf("⚠️ NOWPayments webhook rejected: invalid signature")
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid webhook signature"})
		return
	}

	var payload map[string]interface{}
	if err := json.Unmarshal(body, &payload); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid webhook payload"})
		return
	}
	status := strings.ToLower(asString(payload["payment_status"]))
	orderID := asString(payload["order_id"])
	paymentID := asString(payload["payment_id"])

	// Only terminal successful states credit a wallet. confirmed, sending, and finished
	// are treated as paid; the credit step is idempotent on deposit status.
	if status != "finished" && status != "confirmed" && status != "sending" {
		c.JSON(http.StatusOK, gin.H{"status": "ignored", "paymentStatus": status})
		return
	}
	if orderID == "" && paymentID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Webhook is missing an order identifier"})
		return
	}

	amount := asFloat(payload["actually_paid"])
	if amount <= 0 {
		amount = asFloat(payload["pay_amount"])
	}

	db.mu.Lock()
	deposit, user, alreadyCredited, err := creditNowPaymentsPaymentLocked(orderID, paymentID, amount, "Crypto gateway IPN", c.ClientIP())
	db.mu.Unlock()
	if err != nil {
		code := http.StatusBadRequest
		if strings.Contains(err.Error(), "not found") {
			code = http.StatusNotFound
		} else if strings.Contains(err.Error(), "lock balance") {
			code = http.StatusInternalServerError
		}
		c.JSON(code, gin.H{"error": err.Error()})
		return
	}
	if alreadyCredited {
		c.JSON(http.StatusOK, gin.H{"status": "ok", "message": "Payment already credited", "deposit": deposit})
		return
	}
	if deposit != nil && deposit.Status != "approved" {
		c.JSON(http.StatusOK, gin.H{"status": "ignored", "message": "Deposit is not pending"})
		return
	}

	_ = user
	c.JSON(http.StatusOK, gin.H{"status": "ok", "message": "Payment captured and wallet credited", "deposit": deposit})
}

// creditNowPaymentsPaymentLocked idempotently settles a pending NOWPayments deposit.
// Caller must hold db.mu.
func creditNowPaymentsPaymentLocked(orderID, paymentID string, paidAmount float64, sourceBasis, clientIP string) (*Deposit, *User, bool, error) {
	index := -1
	for i := range db.Deposits {
		d := &db.Deposits[i]
		if (orderID != "" && d.ID == orderID) || (paymentID != "" && strings.TrimSpace(d.ReferenceUTR) == paymentID) {
			index = i
			break
		}
	}
	if index < 0 {
		return nil, nil, false, fmt.Errorf("no matching deposit for this payment")
	}
	deposit := &db.Deposits[index]
	user, ok := db.Users[deposit.UserID]
	if !ok {
		return deposit, nil, false, fmt.Errorf("deposit owner not found")
	}
	if deposit.Status == "approved" {
		uCopy := user
		return deposit, &uCopy, true, nil
	}
	if deposit.Status != "pending" {
		uCopy := user
		return deposit, &uCopy, false, nil
	}

	amount := paidAmount
	if amount <= 0 {
		amount = deposit.Amount
	}
	amount = math.Round(amount*1e6) / 1e6
	if amount <= 0 {
		return deposit, nil, false, fmt.Errorf("payment did not contain a positive amount")
	}

	if err := ExecutePessimisticBalanceAdjustment(user.ID, amount, 0, 0); err != nil {
		return deposit, nil, false, fmt.Errorf("failed to lock balance for gateway deposit: %w", err)
	}

	nowStr := time.Now().Format("2006-01-02 15:04:05")
	deposit.Status = "approved"
	deposit.Amount = amount
	if paymentID != "" {
		deposit.ReferenceUTR = paymentID
	}

	applyDepositCreditLocked(&user, amount, nowStr)
	db.Users[user.ID] = user
	persistSave(&user)
	persistSave(deposit)
	if user.IsActivated {
		evaluateUserWithSponsorRankLocked(user.ID, nowStr)
	}
	updatedUser := db.Users[user.ID]

	ledgerEntry := LedgerEntry{
		ID:               nextID("LEDG"),
		Date:             nowStr,
		UserID:           updatedUser.ID,
		UserName:         updatedUser.Name,
		Type:             "DEPOSIT",
		Description:      fmt.Sprintf("Hosted gateway USDT deposit (Payment: %s)", deposit.ReferenceUTR),
		Credit:           amount,
		Debit:            0,
		Balance:          updatedUser.DepositWallet,
		Reference:        deposit.ID,
		Category:         "DEPOSIT",
		CalculationBasis: sourceBasis,
		GrossAmount:      amount,
		NetAmount:        amount,
		Status:           "approved",
		AgentID:          updatedUser.AssignedAgent,
	}
	db.Ledger = append([]LedgerEntry{ledgerEntry}, db.Ledger...)
	persistCreate(&ledgerEntry)

	LogAuditEvent("CRYPTO_GATEWAY_DEPOSIT", updatedUser.ID, updatedUser.ID, amount, clientIP,
		fmt.Sprintf("NOWPayments %s confirmed for deposit %s", deposit.ReferenceUTR, deposit.ID), "SUCCESS")

	return deposit, &updatedUser, false, nil
}

// ============================================================
// Handler: poll a crypto deposit's status (gateway checkout UI)
// ============================================================

func handleCryptoDepositStatus(c *gin.Context) {
	id := c.Param("id")
	role := c.GetString("role")
	userID := currentUserID(c)

	db.mu.RLock()
	var found *Deposit
	for i := range db.Deposits {
		if db.Deposits[i].ID == id && (role == "admin" || db.Deposits[i].UserID == userID) {
			cp := db.Deposits[i]
			found = &cp
			break
		}
	}
	apiKey := resolveNowPaymentsApiKey(db.Gateway)
	var walletBal float64
	var isActivated bool
	if found != nil {
		if u, ok := db.Users[found.UserID]; ok {
			walletBal = u.DepositWallet
			isActivated = u.IsActivated
		}
	}
	db.mu.RUnlock()

	if found == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deposit not found"})
		return
	}

	paymentStatus := ""
	var actuallyPaid float64
	if found.Status == "pending" && apiKey != "" && strings.TrimSpace(found.ReferenceUTR) != "" &&
		strings.Contains(strings.ToLower(found.Method), "nowpayments") {
		httpReq, err := http.NewRequest(http.MethodGet, nowPaymentsAPI+"/payment/"+url.PathEscape(strings.TrimSpace(found.ReferenceUTR)), nil)
		if err == nil {
			httpReq.Header.Set("x-api-key", apiKey)
			resp, err := cryptoHTTPClient.Do(httpReq)
			if err == nil {
				raw, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
				resp.Body.Close()
				if resp.StatusCode >= 200 && resp.StatusCode < 300 {
					var np map[string]interface{}
					if json.Unmarshal(raw, &np) == nil {
						paymentStatus = strings.ToLower(asString(np["payment_status"]))
						actuallyPaid = asFloat(np["actually_paid"])
						paidAmt := actuallyPaid
						if paidAmt <= 0 {
							paidAmt = asFloat(np["pay_amount"])
						}
						if paymentStatus == "finished" || paymentStatus == "confirmed" || paymentStatus == "sending" {
							db.mu.Lock()
							creditedDep, creditedUser, _, cerr := creditNowPaymentsPaymentLocked(
								found.ID, strings.TrimSpace(found.ReferenceUTR), paidAmt, "Crypto gateway status sync", c.ClientIP(),
							)
							if cerr == nil && creditedDep != nil {
								cp := *creditedDep
								found = &cp
							}
							if creditedUser != nil {
								walletBal = creditedUser.DepositWallet
								isActivated = creditedUser.IsActivated
							}
							db.mu.Unlock()
						}
					}
				}
			}
		}
	}

	if paymentStatus == "" && found.Status == "approved" {
		paymentStatus = "finished"
	} else if paymentStatus == "" {
		paymentStatus = found.Status
	}

	c.JSON(http.StatusOK, gin.H{
		"id":            found.ID,
		"userId":        found.UserID,
		"userName":      found.UserName,
		"amount":        found.Amount,
		"method":        found.Method,
		"referenceUtr":  found.ReferenceUTR,
		"status":        found.Status,
		"createdAt":     found.CreatedAt,
		"paymentStatus": paymentStatus,
		"actuallyPaid":  actuallyPaid,
		"wallet":        walletBal,
		"isActivated":   isActivated,
	})
}
