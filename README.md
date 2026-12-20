# 🌿 EcoRiwaaz

### Celebrate your traditions. Create a better legacy.

## Problem Statement

Indian weddings generate significant amounts of avoidable waste through excess food preparation, single-use plastics, excessive electricity consumption and conventional fireworks. With multiple ceremonies, large guest lists and complex coordination, couples and planners often lack the time and tools to track these impacts or manage sustainable alternatives. Existing planning solutions focus on organising celebrations, but rarely address their environmental footprint.

## Proposed Solution

**EcoRiwaaz** is a sustainable wedding planning platform built specifically around the way Indian weddings are organised. It brings together event planning, resource tracking, ML-assisted food preparation, food rescue coordination and environmental impact assessment.

Instead of expecting users to calculate everything themselves, EcoRiwaaz provides guided workflows for:

- Auditing plastic usage through a predefined, editable catalogue and suggesting sustainable material swaps.
- Planning venue lighting around event timelines and individual zones, while preserving safety-critical lighting.
- Predicting food preparation requirements and potential surplus using a TypeScript-based 16-tree Random Forest model.
- Connecting eligible food surplus with city-based NGOs for pickup and donation tracking.
- Exploring alternatives to conventional fireworks and suggesting a Dharti Sankalp sapling ceremony when configured impact thresholds are crossed.
- Coordinating wedding staff through a downloadable PWA with task tracking, reminders and WhatsApp notifications.
- Using an AI assistant for sustainable planning queries and recommendations.
- Tracking baseline estimates, optimised estimates, recorded outcomes and verified impact separately.

All calculations use a shared TypeScript engine that runs in both the Next.js frontend and AWS Lambda backend. This keeps the calculation logic consistent across the application.

The experience concludes with a **Green Mandap Keepsake**, featuring a sustainability summary, unique ID and QR-based verification. It is designed to celebrate a wedding's sustainability efforts, not to act as an official government or ISO certification.

## Key Features

| Module | What it does |
|---|---|
| Wedding Planner | Configure wedding details, ceremonies, guest counts and event timelines. |
| Plastic Audit | Track plastic across seven categories and explore sustainable alternatives. |
| Smart Lighting | Configure venue zones, schedule lighting and estimate energy impact. |
| Food Surplus Prediction | Predict preparation requirements, potential surplus and dish-level estimates. |
| NGO Food Rescue | Discover NGOs by city, list eligible surplus and track donation handovers. |
| Sustainable Celebrations | Explore fireworks alternatives and automatic Dharti Sankalp suggestions. |
| Staff PWA | Assign tasks, track completion and send reminders and WhatsApp notifications. |
| AI Assistant | Get assistance with wedding planning and sustainable alternatives. |
| Impact Scorecard | Compare estimated, optimised, recorded and verified outcomes. |
| Green Mandap Keepsake | Generate a personalised impact keepsake with QR verification. |

## Layout

```text
EcoRiwaaz/
├── shared/       # Shared calculation engine, types, factors and demo data
├── backend/      # AWS Lambda handlers (TypeScript)
├── frontend/     # Next.js 14 application
├── scripts/      # Seed data and smoke tests
├── template.yaml # AWS SAM infrastructure definition
└── amplify.yml   # Amplify frontend build configuration
```

The `shared/` calculation engine is consumed by both the browser and backend Lambda functions. Backend code is bundled using esbuild through AWS SAM.

## AWS Services and What They Do

| Service | Use |
|---|---|
| API Gateway (HTTP API) | Backend endpoints, throttling, CORS and access logs |
| Lambda (ARM64, Node.js 20) | Serverless backend operations |
| DynamoDB | On-demand single-table storage with one GSI for application data and lookups |
| S3 | Private, encrypted storage for floor plans, evidence and generated reports |
| SNS | NGO listing alerts, donation updates and monitoring alarms |
| Cognito | Optional authentication with a JWT authorizer and `couple` and `ngo` groups |
| EventBridge | Scheduled execution of staff reminder workflows |
| CloudWatch | Logs, monitoring and API 5xx alarms |
| Budgets | Optional monthly spending alerts through `BudgetEmail` |
| Bedrock | Optional AI assistant integration through `BedrockModelId` |
| Amplify Hosting | Frontend deployment from GitHub |

### Backend Lambda Handlers

The backend is organised into independent handlers covering:

- Wedding management
- Calculations and interventions
- Plastic audits and evidence
- Food planning and prediction
- NGO discovery and food listings
- Donation tracking
- Impact and scorecards
- Green Mandap keepsakes
- Reports and uploads
- AI assistant
- Staff reminders

## Food Surplus Prediction

The food prediction module is implemented in `shared/calc/foodMl.ts`.

It uses a **16-tree Random Forest Regressor written in TypeScript**, allowing the same prediction logic to run in the browser and within AWS Lambda without a separate Python inference service.

**Input features include:**
- Expected attendance and attendance gap
- Meal and cuisine type
- Dish count
- Serving style
- Event type
- Historical surplus ratio
- Planned food quantity

**Prediction outputs include:**
- Recommended preparation quantity
- Predicted surplus in kilograms
- Confidence range based on ensemble variance
- Top prediction drivers
- Dish-level estimates

The model also uses different calibration stages based on available recorded events:

- **Fewer than 5 events:** Baseline synthetic estimates using attendance and portion heuristics with reference priors.
- **5–11 events:** Hybrid calibration using real records alongside reference priors.
- **12 or more events:** Calibration using recorded real outcomes.

These outputs are estimates and should not be interpreted as guaranteed food quantities or donation amounts.

## Run Locally (No AWS Needed)

### Prerequisites
- Node.js 20
- npm

```bash
npm run install:all
npm test
npm run dev
```

Open `http://localhost:3000`.

The application supports demo mode with state stored in browser `localStorage`, so the core experience and calculation engine can be explored without configuring AWS.

## Deploy

### Prerequisites
- AWS CLI configured using `aws configure`
- AWS SAM CLI
- Node.js 20
- An AWS account

Check current AWS pricing, Free Tier eligibility and regional charges before deployment. AWS services may incur costs depending on usage and configuration.

### 1. Deploy the backend

```bash
sam build
sam deploy --guided
```

Note the `ApiUrl` and `TableName` values in the deployment outputs.

Useful parameters include:

```text
NotifyEmail=you@example.com
BudgetEmail=you@example.com
EnableAuth=true
AllowedOrigin=https://<amplify-url>
```

### 2. Seed data

```bash
TABLE_NAME=EcoRiwaaz-dev AWS_REGION=ap-south-1 npm run seed
```

### 3. Deploy the frontend

1. Push the repository to GitHub.
2. Open AWS Amplify Console.
3. Select **Host web app** and connect the repository.
4. Amplify uses the included `amplify.yml` build configuration.
5. Set `NEXT_PUBLIC_API_BASE_URL` to the deployed API Gateway URL.
6. Once the Amplify URL is available, update `AllowedOrigin` in the backend deployment configuration to match it.

## API Reference

### Weddings and Impact
- `POST /weddings`
- `GET|PUT /weddings/{id}`
- `GET /weddings/{id}/interventions`
- `POST /weddings/{id}/interventions/apply`
- `GET /weddings/{id}/scorecard`
- `GET /weddings/{id}/impact`
- `POST /weddings/{id}/measured-kwh`

### Plastic Audit
- `GET /plastic/catalogue`
- `PUT /plastic/catalogue/{itemId}`
- `GET|PUT /weddings/{id}/plastic`
- `POST /weddings/{id}/plastic/setup`
- `POST /weddings/{id}/plastic/copy-event`
- `POST /weddings/{id}/plastic/parse-invoice`
- `POST /weddings/{id}/plastic/supplier-submit`

### Lighting and Celebrations
- `POST /fireworks/calc`
- `POST /lighting/calc`
- `POST /lighting/ops-sheet`

### Food and Donations
- `POST /food/plan`
- `POST /food/predict`
- `POST|GET /weddings/{id}/listings`
- `POST /weddings/{id}/food-outcomes`
- `POST /weddings/{id}/plate-waste`
- `POST /weddings/{id}/donations/{did}/transition`

### NGOs
- `GET /ngos?city=`
- `GET /ngos/ifsa?city=`
- `POST /ngos/import`
- `PUT /ngos/{id}`
- `GET /ngos/{id}/inbox`

### Certification
- `GET /weddings/{id}/certification`
- `POST /weddings/{id}/certification/issue`
- `POST /weddings/{id}/certification/pdf`
- `GET /certifications/{certId}/verify`

### Staff Reminders and Notifications
- `GET /weddings/{id}/reminders`
- `POST /weddings/{id}/reminders/sync`
- `POST /weddings/{id}/reminders/{rid}/ack`
- `POST /weddings/{id}/reminders/dispatch`
- `POST /push/subscribe`
- `GET /push/vapid-public-key`

### Reports, Uploads and Assistant
- `POST /weddings/{id}/report`
- `POST /uploads/floorplan`
- `POST /uploads/plastic-evidence`
- `POST /assistant`

For request and response schemas, refer to the corresponding backend handlers and shared types.

## Integration Boundaries and Data Integrity

A few implementation decisions are important to how EcoRiwaaz reports its impact:

- **Plastic weights and emission factors:** Default values in `shared/data/plasticCatalogue.ts` and `shared/data/factors.ts` are indicative reference values. They are versioned and can be edited by an admin. Paper and leaf materials distinguish between unlined materials and plastic-lined products.
- **Invoice parsing:** CSV and text lines can be parsed into draft candidates. Users must confirm material and weight. Binary image/PDF OCR requires an external OCR integration such as Amazon Textract. Uploaded evidence remains private and is not automatically verified.
- **Food safety:** Unsafe food listings are rejected server-side. Donation records follow a defined state machine. Food is not counted as donated until collection and completion are recorded.
- **Impact accounting:** Projected, estimated, recorded and verified results remain separate. Verified scores only count supported evidence, such as metered electricity, recorded NGO handovers, planting evidence and confirmed events.
- **Lighting safety:** Emergency lighting is never reduced, and safety-critical zones cannot fall below the configured minimum.
- **Interventions:** Accepted suggestions and implemented changes are tracked separately to avoid counting an unimplemented intervention as achieved impact.
- **Green Mandap Keepsake:** Includes a unique ID, integrity hash, QR verification and downloadable output. It is a self-reported EcoRiwaaz keepsake, not an official government or ISO certification.
- **Environmental indicators:** Saplings and tree-year equivalents are reference indicators, not carbon offsets. EcoRiwaaz does not make AQI improvement claims.

## Why We Built It

We wanted to work on a problem close to our everyday lives and bring together web development, machine learning and cloud computing in a practical way.

EcoRiwaaz is our attempt to make sustainability part of wedding planning itself, from estimating resources before an event to recording what happens afterwards.

**The goal isn't to make celebrations smaller. It's to make the way we celebrate more thoughtful.** 🌱