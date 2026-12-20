# EcoRiwaaz

Celebrate your traditions. Create a better legacy.

## Problem Statement
Indian weddings are joyful, multi-day celebrations, yet they often generate avoidable single-use plastic waste, food surplus, heavy electricity consumption from full-brightness venue lighting, and air/noise pollution from fireworks. Existing sustainability tools feel like rigid compliance forms—couples, families, and vendors rarely have the time to weigh every disposable item, calculate emissions, or coordinate safe surplus-food rescue.

## Proposed Solution
**EcoRiwaaz** is a warm, easy-to-use sustainable Indian wedding planner built on a serverless AWS backend. Instead of complicated forms, it offers guided quick-entry workflows (1–2 minute plastic audits with predefined reference weights, simple fireworks alternatives, timeline-aware lighting, ML-assisted food planning with FSSAI-aligned NGO food rescue, and automatic *Dharti Sankalp* sapling-ceremony suggestions) powered by a single shared calculation engine used by both the Next.js frontend and AWS Lambda functions. Every impact metric clearly separates estimated, recorded, and verified outcomes, culminating in a celebratory, non-competitive **Green Mandap Keepsake** with QR verification.

## Layout
- `shared/` calculation engine, types, demo data (used by both Lambdas and the browser)
- `backend/` Lambda handlers (TypeScript, AWS SDK v3, bundled by SAM with esbuild)
- `frontend/` Next.js 14, Tailwind, Framer Motion, Recharts
- `template.yaml` all AWS resources (SAM). `amplify.yml` frontend hosting build
- `scripts/` seed data and smoke tests

## AWS services and what they do
| Service | Use |
|---|---|
| API Gateway (HTTP API) | All endpoints, throttled, access logs to CloudWatch |
| Lambda (arm64, Node 20) | weddings, calc, food, ngo, donations, reports, uploads, assistant, reminders |
| DynamoDB (on-demand, single table + 1 GSI) | weddings, listings, donations, NGOs, reminders. No scans |
| S3 (private, encrypted) | floor plans via presigned PUT, PDF reports via presigned GET |
| SNS | NGO listing alerts, donation status updates, alarms; optional email subscription |
| Cognito | optional; `EnableAuth=true` adds a JWT authorizer, groups `couple` and `ngo` |
| EventBridge | daily schedule invoking the reminders Lambda |
| CloudWatch | 14-day log groups, API 5xx alarm to SNS |
| Budgets | optional monthly alert (`BudgetEmail`) |
| Bedrock | optional (`BedrockModelId`); Malli is deterministic without it |
| Amplify Hosting | deploys `frontend/` from GitHub |

## Run locally (no AWS needed)
```bash
npm run install:all
npm test                 # engine smoke tests
npm run dev              # http://localhost:3000 (demo mode, state in localStorage)
```

## Deploy
Prereqs: AWS CLI configured (`aws configure`), AWS SAM CLI, Node 20. Check Free Tier/credit eligibility and regional pricing first; nothing here needs a paid upgrade.
```bash
sam build && sam deploy --guided          # note ApiUrl, TableName in Outputs
#   useful parameters: NotifyEmail=you@x.com BudgetEmail=you@x.com EnableAuth=true AllowedOrigin=https://<amplify-url>
TABLE_NAME=EcoRiwaaz-dev AWS_REGION=ap-south-1 npm run seed
```
Frontend: push to GitHub, then Amplify Console > Host web app > pick the repo (it reads `amplify.yml`), and set `NEXT_PUBLIC_API_BASE_URL` to the ApiUrl. After you know the Amplify URL, redeploy with `AllowedOrigin=<that URL>`.

## API
`POST /weddings` · `GET|PUT /weddings/{id}` · `GET /weddings/{id}/interventions` · `POST /weddings/{id}/interventions/apply` · `GET /weddings/{id}/scorecard` · `GET /weddings/{id}/impact` · `POST /weddings/{id}/measured-kwh` · `GET /factors` · `GET /plastic/catalogue` · `PUT /plastic/catalogue/{itemId}` · `GET|PUT /weddings/{id}/plastic` · `POST /weddings/{id}/plastic/setup` · `POST /weddings/{id}/plastic/copy-event` · `POST /weddings/{id}/plastic/parse-invoice` · `POST /weddings/{id}/plastic/supplier-submit` · `GET /weddings/{id}/certification` · `POST /weddings/{id}/certification/issue` · `POST /weddings/{id}/certification/pdf` · `GET /certifications/{certId}/verify` · `POST /fireworks/calc` · `POST /lighting/calc` · `POST /lighting/ops-sheet` · `POST /food/plan` · `POST /food/predict` · `POST|GET /weddings/{id}/listings` · `POST /weddings/{id}/food-outcomes` · `POST /weddings/{id}/plate-waste` · `POST /weddings/{id}/donations/{did}/transition` · `GET /ngos?city=` · `GET /ngos/ifsa?city=` · `POST /ngos/import` · `PUT /ngos/{id}` · `GET /ngos/{id}/inbox` · `GET /weddings/{id}/reminders` · `POST /weddings/{id}/reminders/sync` · `POST /weddings/{id}/reminders/{rid}/ack` · `POST /weddings/{id}/reminders/dispatch` · `POST /push/subscribe` · `GET /push/vapid-public-key` · `POST /weddings/{id}/report` · `POST /uploads/floorplan` · `POST /uploads/plastic-evidence` · `POST /assistant`

## Integration boundaries & honesty rules built in
- **Plastic weights & factors**: Default weights in `shared/data/plasticCatalogue.ts` and emission factors in `shared/data/factors.ts` are indicative reference values (versioned and editable by admin via `PUT /plastic/catalogue/{itemId}`). Paper/leaf items explicitly distinguish plastic share (0% for unlined leaf/paper, ~10% for PE-lined cups).
- **Invoice OCR**: CSV/text lines are parsed into draft candidates requiring explicit user confirmation of material and weight. Binary image/PDF OCR requires an external OCR integration (e.g. Amazon Textract) — uploaded files are stored privately in S3 (or previewed locally) and never auto-verified.
- **Green Mandap Keepsake**: Celebratory, non-competitive keepsake card with unique ID, integrity hash, scannable QR verification page, and printable/PDF export highlighting relatable impact figures (percentage lighter, smoke reduced, plastic avoided, meals shared, tree-year reference equivalents). Clearly labelled as a self-reported EcoRiwaaz keepsake (not an official government or ISO certification).
- Projected, estimated, recorded and verified results are always separate. The headline verified score only counts metered kWh, NGO-recorded handovers, planting evidence and confirmed events.
- Unsafe food listings are rejected server-side. Donations follow a strict state machine; nothing is "donated" until collection and completion are recorded.
- Emergency lighting is never reduced; safety-critical zones never go below Low.
- Saplings and tree-year equivalents are reference indicators, NEVER counted as carbon offsets. No AQI claims.
