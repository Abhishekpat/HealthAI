# HealthAI Backend - WhatsApp Interactive Messaging

## WhatsApp Integration Features

### 🔄 Interactive Medication Reminders
- Sends WhatsApp messages with YES/NO confirmation options
- **NEW**: Interactive button messages with Confirm ✅ and Cancel ❌ buttons
- Automatically processes patient replies without requiring app login
- Supports multiple languages (English, Spanish, French, Swahili)
- Secure patient identification using phone numbers

### 📱 Webhook Processing
- Handles incoming WhatsApp messages via Twilio webhook
- **NEW**: Processes interactive button clicks (confirm_medication, cancel_medication)
- Automatically executes `markMedicationTaken` when patient confirms
- Sends contextual auto-replies based on patient responses
- Tracks confirmation status and updates adherence rates

### 🔐 Security Features
- No frontend tokens required - uses phone number identification
- Automatic confirmation expiration (4 hours)
- Secure patient lookup and validation
- Comprehensive error handling and logging

## API Endpoints

### WhatsApp Webhook
```
POST /api/whatsapp-interactive/webhook
```
- Receives Twilio WhatsApp webhook calls
- **NEW**: Processes both text messages and interactive button clicks
- Processes patient replies automatically
- Executes medication confirmation logic
- Sends auto-replies to patients

### Test Interactive Message
POST /api/medications/test-interactive-buttons
```
- Send test interactive WhatsApp reminder with Confirm/Cancel buttons
- Requires: patientId, medicationName, scheduledTime
- Returns: delivery status and pending confirmations count
POST /api/medications/test-whatsapp
```
- Send test interactive WhatsApp reminder
- Requires: patientId, medicationName, scheduledTime
- Returns: delivery status and pending confirmations count

### Service Status
```
GET /api/whatsapp/status
```
- Check WhatsApp service configuration
- View pending confirmations count
- List supported commands and features

## Twilio Webhook Configuration

Configure your Twilio WhatsApp webhook URL:
```
https://your-domain.com/api/whatsapp/webhook
GET /api/whatsapp-interactive/status
```
- Check interactive WhatsApp service configuration
- View pending confirmations count
https://your-domain.com/api/whatsapp-interactive/webhook

## Supported Patient Commands

- **Confirm ✅ Button**: Automatically marks medication as taken
- **Cancel ❌ Button**: Marks medication as missed and alerts NGO
- **Button Tracking**: Full audit trail of button interactions
### Positive Confirmations
- English: YES, Y, TAKEN, DONE, OK, CONFIRMED
- Spanish: SÍ, SI, TOMADO, HECHO, VALE
- French: OUI, PRIS, FAIT, CONFIRMÉ
- Swahili: NDIO, NIMECHUKUA, TUMEKUWA

### Negative Confirmations
- English: NO, N, MISSED, FORGOT, NOT TAKEN
- Spanish: NO, PERDIDO, OLVIDÉ, NO TOMADO
- French: NON, MANQUÉ, OUBLIÉ, PAS PRIS
- Swahili: HAPANA, SIKUCHUKUA, NIMESAHAU

### Help Requests
- English: HELP, ASSIST, SUPPORT, INFO
- Spanish: AYUDA, ASISTENCIA, INFORMACIÓN
- French: AIDE, ASSISTANCE, INFORMATION
- Swahili: MSAADA, USAIDIZI, HABARI

## Implementation Flow

2. **Button Response**: Patient clicks Confirm ✅ or Cancel ❌ button
3. **Webhook Processing**: Twilio forwards button click to `/api/whatsapp-interactive/webhook`
4. **Automatic Execution**: System identifies button and executes `markMedicationAsTaken` or `markMedicationAsMissed`
5. **Confirmation**: Patient receives auto-reply confirming their action
6. **Database Update**: Dose logs and adherence rates updated automatically
7. **Fallback Support**: Text replies (YES/NO) still work as backup
1. **Scheduled Reminder**: System sends interactive WhatsApp message at medication time
2. **Patient Reply**: Patient responds with YES/NO via WhatsApp
3. **Webhook Processing**: Twilio forwards reply to `/api/whatsapp/webhook`
4. **Automatic Execution**: System identifies patient and executes `markMedicationTaken`
5. **Confirmation**: Patient receives auto-reply confirming their action
6. **Database Update**: Dose logs and adherence rates updated automatically

## Error Handling

- Invalid phone numbers: Graceful fallback with error logging
- Expired confirmations: Automatic cleanup with patient notification
- Network failures: Retry logic with exponential backoff
- Button processing errors: Fallback to text message processing

## Monitoring

- Real-time pending confirmations tracking
- Interactive vs text response analytics
- Patient engagement analytics
- Comprehensive error logging

## Security Considerations

- Phone number validation and sanitization
- Confirmation expiration to prevent replay attacks
- Patient verification before medication logging
- Secure webhook signature validation (recommended for production)
- Button payload validation and sanitization