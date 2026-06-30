# Razorpay Wallet Integration — Implementation Plan

## Overview

Integrate Razorpay payment gateway into the ArogyaSeva app to allow users to top up their in-app wallet. The flow covers fetching the current wallet balance, creating a Razorpay order, launching the Razorpay checkout, and verifying the payment on success.

---

## Credentials & Configuration

| Key | Value |
|-----|-------|
| Razorpay Key ID | `rzp_test_T7kU7BFaZutBLz` |
| Razorpay Key Secret | `wex585oIrih4UoynddGqbHYp` |
| Environment | Test |
| Currency | INR |

> ⚠️ Move these to environment variables / `.env` before going to production.

---

## API Reference

### 1. Fetch Wallet Balance

| Property | Value |
|----------|-------|
| Method | `GET` |
| URL | `https://admin.arogyaseva.co.in/api/wallet-balance/1` |

**Notes:**
- Replace `1` with the dynamic `user_id` of the logged-in user.
- Call this on the wallet screen load and after every successful payment to refresh the displayed balance.

---

### 2. Create Wallet Order

| Property | Value |
|----------|-------|
| Method | `POST` |
| URL | `https://admin.arogyaseva.co.in/api/create-wallet-order` |
| Content-Type | `multipart/form-data` |

**Request Body:**

| Key | Value |
|-----|-------|
| `user_id` | `1` (dynamic) |
| `amount` | `500` (entered by user, in INR) |

**Sample Response:**
```json
{
  "status": true,
  "message": "Wallet order created successfully.",
  "data": {
    "wallet_transaction_id": 1,
    "transaction_id": "WT1782819989",
    "razorpay_order_id": "order_T7pauUmRQ3J9m0",
    "razorpay_key": "rzp_test_T7kU7BFaZutBLz",
    "currency": "INR",
    "amount": 50000
  }
}
```

> ℹ️ `amount` in the response is in **paise** (₹500 = 50000 paise). Use this value directly when initializing the Razorpay checkout.

**Side Effect:** Stores a transaction record in the DB with `payment_status = pending`.

---

### 3. Verify Wallet Payment

| Property | Value |
|----------|-------|
| Method | `POST` |
| URL | `https://admin.arogyaseva.co.in/api/verify-wallet-payment` |
| Content-Type | `application/json` |

**Request Body:**
```json
{
  "razorpay_order_id": "order_T7pauUmRQ3J9m0",
  "razorpay_payment_id": "pay_xxxxxxxxx",
  "razorpay_signature": "xxxxxxxxxxxx"
}
```

**Side Effects on Success:**
- Updates `payment_status` → `approved`
- Credits the wallet balance for the user

---

## Full Payment Flow

```
User enters amount → Tap "Pay Now"
        ↓
POST /api/create-wallet-order
  { user_id, amount }
        ↓
Receive razorpay_order_id, razorpay_key, amount (paise)
        ↓
Launch Razorpay Checkout SDK
  (key, order_id, amount, currency)
        ↓
User completes payment in Razorpay UI
        ↓
SDK returns: razorpay_payment_id, razorpay_signature
        ↓
POST /api/verify-wallet-payment
  { razorpay_order_id, razorpay_payment_id, razorpay_signature }
        ↓
On success → Refresh wallet balance via GET /api/wallet-balance/{user_id}
        ↓
Show success screen / updated balance
```

---

## Flutter Implementation Steps

### Step 1 — Add Dependency

Add the Razorpay Flutter SDK to `pubspec.yaml`:

```yaml
dependencies:
  razorpay_flutter: ^1.3.7
```

Run `flutter pub get`.

---

### Step 2 — Wallet Screen UI

- Display current wallet balance fetched from `GET /api/wallet-balance/{user_id}`.
- Provide an amount input field with a "Pay Now" button.
- Show a loading state while the order is being created.

---

### Step 3 — Create Order on "Pay Now"

```dart
final response = await http.post(
  Uri.parse('https://admin.arogyaseva.co.in/api/create-wallet-order'),
  body: {
    'user_id': '1',        // Replace with actual user id
    'amount': amountController.text,
  },
);
final data = jsonDecode(response.body)['data'];
```

---

### Step 4 — Launch Razorpay Checkout

```dart
var options = {
  'key': data['razorpay_key'],
  'amount': data['amount'],                   // already in paise
  'currency': data['currency'],
  'order_id': data['razorpay_order_id'],
  'name': 'ArogyaSeva',
  'description': 'Wallet Top-up',
  'prefill': {
    'contact': userPhone,
    'email': userEmail,
  }
};

_razorpay.open(options);
```

---

### Step 5 — Handle Razorpay Callbacks

```dart
void _handlePaymentSuccess(PaymentSuccessResponse response) {
  // response.orderId, response.paymentId, response.signature
  verifyPayment(
    orderId:    response.orderId,
    paymentId:  response.paymentId,
    signature:  response.signature,
  );
}

void _handlePaymentError(PaymentFailureResponse response) {
  // Show error to user; transaction remains pending in DB
}

void _handleExternalWallet(ExternalWalletResponse response) {
  // Handle if needed
}
```

---

### Step 6 — Verify Payment

```dart
Future<void> verifyPayment({orderId, paymentId, signature}) async {
  final response = await http.post(
    Uri.parse('https://admin.arogyaseva.co.in/api/verify-wallet-payment'),
    headers: {'Content-Type': 'application/json'},
    body: jsonEncode({
      'razorpay_order_id':   orderId,
      'razorpay_payment_id': paymentId,
      'razorpay_signature':  signature,
    }),
  );

  if (jsonDecode(response.body)['status'] == true) {
    // Refresh wallet balance
    fetchWalletBalance();
    // Navigate to success screen
  } else {
    // Show failure message
  }
}
```

---

## Error Handling Checklist

| Scenario | Handling |
|----------|----------|
| Network failure on create order | Show retry prompt |
| User dismisses Razorpay UI | `_handlePaymentError` — keep pending transaction, allow retry |
| Verification API fails | Show "Payment received but verification pending, contact support" |
| Invalid amount (zero / negative) | Validate on client before calling create order |
| Session / user_id missing | Redirect to login |

---

## Testing Checklist

- [ ] Wallet balance loads correctly on screen open
- [ ] Order creation returns valid `razorpay_order_id`
- [ ] Razorpay test checkout opens with correct amount
- [ ] Payment success callback fires with all three fields
- [ ] Verify API returns `status: true` and wallet balance updates
- [ ] Payment failure is handled gracefully without crashing
- [ ] Test with Razorpay test card: `4111 1111 1111 1111`, CVV: any, Expiry: any future date

---

## Go-Live Checklist

- [ ] Replace `rzp_test_*` keys with `rzp_live_*` keys from Razorpay dashboard
- [ ] Move API keys to environment variables / secure storage (not hardcoded)
- [ ] Enable Razorpay webhook on dashboard pointing to the verify endpoint
- [ ] Test end-to-end on staging with a small live amount (₹1)
- [ ] Confirm `payment_status` transitions in DB (pending → approved)
