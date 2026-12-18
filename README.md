# EcoRiwaaz

Celebrate your traditions. Create a better legacy. A sustainable Indian wedding planner (fireworks alternatives, timeline-aware lighting, food rescue with NGOs, intervention engine, impact scorecard) on a serverless AWS backend.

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
`POST /weddings` · `GET|PUT /weddings/{id}` · `GET /weddings/{id}/interventions` · `POST /weddings/{id}/interventions/apply` · `GET /weddings/{id}/scorecard` · `POST /weddings/{id}/measured-kwh` · `POST /fireworks/calc` · `POST /lighting/calc` · `POST /lighting/ops-sheet` · `POST /food/plan` · `POST /food/predict` · `POST|GET /weddings/{id}/listings` · `POST /weddings/{id}/food-outcomes` · `POST /weddings/{id}/plate-waste` · `POST /weddings/{id}/donations/{did}/transition` · `GET /ngos?city=` · `GET /ngos/ifsa?city=` · `POST /ngos/import` · `PUT /ngos/{id}` · `GET /ngos/{id}/inbox` · `GET /weddings/{id}/reminders` · `POST /weddings/{id}/reminders/sync` · `POST /weddings/{id}/reminders/{rid}/ack` · `POST /weddings/{id}/reminders/dispatch` · `POST /push/subscribe` · `GET /push/vapid-public-key` · `POST /weddings/{id}/report` · `POST /uploads/floorplan` · `POST /assistant`

## Honesty rules built in
- Projected, estimated and verified results are separate. The headline verified score only counts metered kWh, NGO-recorded handovers, planting evidence and confirmed events.
- Unsafe food listings are rejected server-side. Donations follow a strict state machine; nothing is "donated" until collection and completion are recorded.
- Emergency lighting is never reduced; safety-critical zones never go below Low.
- Saplings are tracked, not treated as carbon offsets. No AQI claims. Not an official certification.

## Before you present or publish
- **Fireworks emission factors in `shared/data/factors.ts` are placeholders.** Replace them with documented figures (and update `source`) before claiming real numbers. The grid factor (0.71 kg CO2/kWh) should be checked against the latest CEA CO2 Baseline Database.
- Demo NGOs are fictional (`verification: "demo"`). Add real partners with `PUT /ngos/{id}` only after verifying them.
- The demo API is open unless `EnableAuth=true`. The NGO and donation endpoints are not role-restricted per record in demo mode; add per-record ownership checks before real use.
