#!/usr/bin/env bash
set -e

echo "=============== DEMO START ==============="

# 1) Create campaign
CAMP=$(curl -s -X POST http://localhost:8080/api/campaigns \
  -H "Content-Type: application/json" \
  -d '{"title":"Demo Campaign"}' | jq -r '.id')

echo "Campaign: $CAMP"

# 2) Create idempotent pledge
IDEMP="demo-$(date +%s)"
echo "Idempotency Key: $IDEMP"

PLEDGE=$(curl -s -X POST http://localhost:8080/api/pledges \
  -H "Idempotency-Key: $IDEMP" \
  -H "Content-Type: application/json" \
  -d "{\"campaign_id\":\"$CAMP\",\"amount\":1000}")

echo "Pledge Response:"
echo "$PLEDGE" | jq .

PLEDGE_ID=$(echo "$PLEDGE" | jq -r '.id')
echo "PLEDGE_ID: $PLEDGE_ID"

# 3) Attach external payment id
MYSQL_CID=$(docker ps -q -f "ancestor=mysql:8.0" | head -n1)
docker exec -i $MYSQL_CID sh -c \
 "mysql -u root -ppassword careforall -e \
  \"UPDATE pledges SET external_payment_id='pay-demo' WHERE id='$PLEDGE_ID';\""

# 4) Send webhook CAPTURED
echo "Webhook: CAPTURED"
curl -s -X POST http://localhost:8080/internal/payment/webhook \
  -H "Content-Type: application/json" \
  -d "{\"event_id\":\"ev1\",\"external_payment_id\":\"pay-demo\",\"type\":\"captured\"}" | jq .

sleep 3

# 5) Check totals
echo "Totals:"
curl -s http://localhost:8080/api/totals/$CAMP | jq .

echo "=============== DEMO END ==============="
