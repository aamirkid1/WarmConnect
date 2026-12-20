# Amazon Winter Hacks
Team Banana | WarmConnect


**WarmConnect** is a smart winter-relief coordination platform that connects collection centres, shelters, administrators, and volunteers to streamline the distribution of essential winter supplies.  
It helps manage assistance reports, shelter requests, inventory, resource allocations, and volunteer deliveries through a centralized web application.  
The project combines a Next.js frontend, a Python AWS Lambda backend, and DynamoDB for data management, with AWS SAM for serverless development and deployment.

## Features

- Role-based dashboards for Admin, Collection Centre, Shelter, Volunteer, and Reporter
- Admin operations dashboard with reports, shelter requests, users, and collection centres overview
- Assistance report submission, verification, urgency prioritization, and management
- Shelter requests for essential winter supplies with quantity and status tracking
- Collection centre inventory management and stock updates
- Resource allocation management to coordinate supplies with shelter requirements
- Volunteer delivery management with claim, pickup, in-transit, and delivered status transitions
- REST API for backend operations
- Transactional updates for delivery and linked allocation status
- Centralized coordination of winter-relief operations

## Tech Stack

- **Next.js / React / TypeScript** – Frontend and interactive dashboards
- **Tailwind CSS** – UI styling
- **Python** – Backend business logic
- **AWS Lambda** – Serverless backend functions
- **Amazon API Gateway** – REST API access
- **Amazon DynamoDB** – Database for users, reports, requests, inventory, allocations, and deliveries
- **AWS SAM** – Serverless application development and local testing
- **DynamoDB Local** – Local database development and testing
- **Docker Desktop** – Local container-based development and testing
- **Git / GitHub** – Version control and collaboration

## Installation & Setup

### 1. Backend (Python + AWS SAM)

```bash
cd WarmConnect
python -m venv .venv
```

Activate the virtual environment in Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install backend dependencies:

```bash
pip install -r backend/requirements.txt
```

### Create Admin Account

After installing the backend dependencies and activating the virtual environment, run the following command from the project root directory to create the initial administrator account:

```bash
python -m backend.database.seed.create_admin

Build the SAM application:

```bash
sam build --template infrastructure/template.yaml --build-dir C:\sam-build\warmconnect
```

Start the local API:

```bash
sam local start-api --template C:\sam-build\warmconnect\template.yaml --host 127.0.0.1 --port 3001
```

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

The frontend will normally run at:

```text
http://localhost:3000
```

The backend API will normally run at:

```text
http://127.0.0.1:3001
```

Ensure DynamoDB Local is running and the backend environment is configured for local development before starting the application.





The current prototype is developed and tested locally using Next.js, SAM Local, and DynamoDB Local. Cloud deployment can be configured using the corresponding AWS services.

## Team Members

- [Mohd Aaqib](https://github.com/aamirkid1)
- [Abida Argawan](https://github.com/aby-TT)
- [Wardah Tanveer](https://github.com/WardahTanveer)

---

**Built for Amazon Winter Hacks by Team Banana.**
