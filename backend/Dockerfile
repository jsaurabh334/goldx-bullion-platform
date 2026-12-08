# Stage 1: Compile static Go binary for Linux (Hostinger KVM2)
FROM golang:1.24-alpine AS builder
WORKDIR /app

COPY go.mod go.sum ./
RUN go mod download

COPY *.go ./
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -ldflags="-s -w" -o goldx-server .

# Stage 2: Minimal production runtime
FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata curl
WORKDIR /app

COPY --from=builder /app/goldx-server /app/goldx-server

EXPOSE 8085
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8085/api/health || exit 1

CMD ["/app/goldx-server"]
