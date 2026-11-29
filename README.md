# MediCore

> A cloud-native **Patient Management System** built with Java, Spring Boot, and a microservices architecture — using REST, gRPC, and Kafka for communication, and deployed to AWS with infrastructure as code.

![Java](https://img.shields.io/badge/Java-21-orange?logo=openjdk)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.x-6DB33F?logo=springboot)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql)
![Kafka](https://img.shields.io/badge/Apache%20Kafka-event--driven-231F20?logo=apachekafka)
![gRPC](https://img.shields.io/badge/gRPC-protobuf-244c5a)
![Docker](https://img.shields.io/badge/Docker-containerised-2496ED?logo=docker)
![AWS](https://img.shields.io/badge/AWS-ECS%20%7C%20RDS%20%7C%20MSK-FF9900?logo=amazonaws)
![Status](https://img.shields.io/badge/status-in%20development-yellow)

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
  - [Development Architecture](#development-architecture)
  - [Deployment Architecture (AWS)](#deployment-architecture-aws)
  - [Service Layered Architecture](#service-layered-architecture)
  - [gRPC Architecture](#grpc-architecture)
  - [Kafka Architecture (Event-Driven)](#kafka-architecture-event-driven)
- [Services](#services)
- [Communication Patterns](#communication-patterns)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [API Overview](#api-overview)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**MediCore** manages patient records, billing accounts, analytics, and notifications for healthcare providers. Each business capability lives in its own independently deployable Spring Boot microservice with its own database, and services talk to each other through the protocol that fits the interaction:

| Interaction | Protocol | Why |
|---|---|---|
| Client → system | **REST (HTTP/JSON)** via API Gateway | Simple, widely supported, easy to secure |
| Service → service (sync) | **gRPC** | Fast, strongly typed contracts via Protocol Buffers |
| Service → service (async) | **Kafka** | Loose coupling; many consumers can react to the same event |

---

## Key Features

- 🧑‍⚕️ **Patient management:** create, read, update, and delete patient records
- 💳 **Billing:** a billing account is created automatically for each new patient (gRPC)
- 📊 **Analytics:** patient events are consumed from Kafka, stored anonymised, and shown on a dashboard
- 🔔 **Notifications:** patients are emailed when their record is created, updated, or removed (Kafka consumer)
- 🔐 **Security:** JWT bearer-token authentication, enforced at the API Gateway
- 🚪 **Single entry point:** Spring Cloud Gateway routes and secures all client traffic
- 🧪 **Integration tests:** end-to-end tests against the running stack
- ☁️ **Infrastructure as code:** AWS CDK stack, tested locally with **LocalStack**

---

## Tech Stack

| Layer | Technology |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 3, Spring Data JPA, Spring Security, Spring Cloud Gateway |
| Database | PostgreSQL (one database per service) |
| Messaging | Apache Kafka (AWS MSK in production) |
| RPC | gRPC + Protocol Buffers |
| Auth | JWT (bearer tokens) |
| API docs | OpenAPI / Swagger (springdoc) |
| Build | Maven |
| Containers | Docker, Docker Compose |
| Cloud | AWS ECS (Fargate), RDS, MSK, ALB, VPC |
| IaC | AWS CDK (Java) |
| Local cloud | LocalStack |
| Testing | JUnit 5, RestAssured |

---

## Architecture

### Development Architecture

In development, every service runs as a Docker container on a shared **Docker network**. The client only ever talks to the API Gateway.

![MediCore development architecture: client, API Gateway, and microservices on a Docker network communicating over REST, gRPC, and Kafka](docs/images/development-architecture.svg)

### Deployment Architecture (AWS)

The AWS infrastructure is defined as code with **AWS CDK** (`infrastructure/`). Each service runs as an **ECS task** inside an **ECS service** in one Fargate cluster. Only the Application Load Balancer is public; everything else lives in private subnets.

![MediCore deployment architecture on AWS: a VPC across two Availability Zones with public subnets for the load balancer and NAT gateways, and private subnets for the ECS Fargate services, the MSK Kafka brokers and the RDS PostgreSQL databases; Secrets Manager, CloudWatch Logs and Route 53 sit outside the VPC](docs/images/deployment-architecture.svg)

**Availability Zones.** The VPC spans **two Availability Zones** (`maxAzs(2)`), each with a public and a private subnet:

| Component | Across both AZs? | Detail |
|---|---|---|
| Load balancer | ✅ | One ALB node in each public subnet |
| NAT gateways | ✅ | One per AZ, so private subnets keep outbound access if an AZ fails |
| Kafka (MSK) | ✅ | Two brokers, one per private subnet |
| ECS services | Partly | Tasks can run in either AZ; each service currently runs **1 task** (`desiredCount` 1) |
| RDS databases | ❌ | Single-AZ. **Planned:** `multiAz(true)` for a standby with automatic failover |

**Running every service and database in both AZs** needs two CDK changes: `desiredCount(2)` on the ECS services and `multiAz(true)` on the databases. That roughly doubles the ECS and RDS cost, so it is listed as a production step rather than enabled by default.

**Outside the VPC:** Secrets Manager (generated JWT signing key and database passwords, injected into tasks at start), CloudWatch Logs (`/ecs/<service>`), and Route 53 TCP health checks on the databases. Amazon SES for notification emails is planned.

### Service Layered Architecture

Inside each microservice, the code is split into **Controller → Service → Repository** layers. Each layer has one job and talks only to the layer next to it.

![Spring Boot layered architecture: Client to Controller (DTO) to Service (model) to Repository to database](docs/images/spring-boot-layered-architecture.svg)

| Layer | Package | Responsibility | Works with |
|---|---|---|---|
| **Controller** | `controller` | Maps HTTP endpoints, validates input (`@Valid`), returns status codes | Request and response **DTOs** |
| **Service** | `service` | Business rules; converts DTOs to and from domain models (via `mapper`) | DTOs in and out, **models** to the repository |
| **Repository** | `repository` | Data access through `JpaRepository`; no business logic | JPA **entities (models)** |
| **Model** | `model` | JPA entities that map to database tables | – |
| **DTO** | `dto` | Request and response contracts, kept separate from entities | – |

**Why DTOs?** API contracts stay separate from database entities. Internal fields (such as IDs or audit columns) are never exposed by accident, and the database schema can change without breaking clients.

Typical package layout for a service (for example `patient-service`):

```
src/main/java/com/medicore/patientservice/
├── controller/      # PatientController
├── service/         # PatientService
├── repository/      # PatientRepository
├── model/           # Patient (JPA entity)
├── dto/             # PatientRequestDTO, PatientResponseDTO
├── mapper/          # PatientMapper (DTO ↔ model)
├── exception/       # Custom exceptions + GlobalExceptionHandler
└── PatientServiceApplication.java
```

### gRPC Architecture

Clients talk to MediCore over **REST (JSON)**. Inside the Docker network, services talk to each other over **gRPC (Protobuf)**. `billing-service` runs one **gRPC server**, and two services call it through their own **gRPC clients**:

| gRPC client | Calls billing when… |
|---|---|
| `patient-service` | A patient is created, to open a billing account |
| `appointment-service` | An appointment is booked, to bill for it |

![gRPC architecture: the frontend sends REST JSON requests to the patient and appointment services; each has a gRPC client that sends Protobuf requests to the billing service's gRPC server, using a shared billing_service.proto contract](docs/images/grpc-architecture.svg)

**How a request flows** (using patient creation as the example; appointments work the same way):

1. The **frontend** sends `POST /patients` with a JSON body to `patient-service` (REST).
2. `patient-service` saves the patient, then its **gRPC client** calls `CreateBillingAccount` on `billing-service`.
3. The request is sent as **Protobuf** (compact binary) over **HTTP/2** to the **gRPC server** in `billing-service` (port `9001`).
4. `billing-service` creates the account and returns a typed `BillingResponse`.

**The contract: `billing_service.proto`**

All three services share one `.proto` file. At build time it generates the Java classes for the **server** (billing) and the **clients** (patient and appointment), so every side always agrees on method names, fields and types. A mismatch fails at compile time instead of at runtime.

```protobuf
syntax = "proto3";

service BillingService {
  rpc CreateBillingAccount (BillingRequest) returns (BillingResponse);
}

message BillingRequest {
  string patientId = 1;
  string name = 2;
  string email = 3;
}

message BillingResponse {
  string accountId = 1;
  string status = 2;
}
```

**Why gRPC between services, and REST for the client?**

| | REST (JSON) | gRPC (Protobuf) |
|---|---|---|
| Used for | Frontend → services | Service → service |
| Payload | Text (JSON), human-readable | Binary, smaller and faster to parse |
| Transport | HTTP/1.1 | HTTP/2 (multiplexed, persistent connections) |
| Contract | Optional (OpenAPI) | **Required** (`.proto`), with generated, type-safe code |
| Browser support | Native | Needs a proxy (gRPC-Web) |

REST suits clients and browsers. gRPC suits fast, strongly typed internal calls between services.

### Kafka Architecture (Event-Driven)

When something happens that **other services may care about**, `patient-service` doesn't call them directly. It publishes an **event** to a Kafka topic, and each interested service **consumes** it on its own schedule.

![Kafka architecture: the patient service's Kafka producer publishes PatientEvents to the patient topic, which the analytics and notification services each consume independently; billing is still called synchronously over gRPC](docs/images/kafka-architecture.svg)

**How it works:**

1. A client creates a patient with `POST /patients` (REST).
2. `patient-service` saves the patient and calls `billing-service` over **gRPC**, because it needs the answer straight away.
3. `patient-service`'s **Kafka producer** publishes a `PatientEvent` (Protobuf) to the **`patient`** topic, then returns to the client **without waiting** for anyone to read it.
4. `analytics-service` and `notification-service` each have a **Kafka consumer** in their **own consumer group**, so **both** receive every event and process it independently.

**gRPC or Kafka?**

| | gRPC (Patient → Billing) | Kafka (Patient → Analytics, Notification) |
|---|---|---|
| Style | Synchronous request/response | Asynchronous publish/subscribe |
| Caller waits? | Yes, needs the result (`accountId`) | No: fire and forget |
| If the receiver is down | The call fails | The event waits in the topic and is read when the service is back |
| Number of receivers | Exactly one | Any number, added without changing the producer |
| Use it when | You need an answer **now** | Others should **react** to something that happened |

**Running Kafka locally**

Kafka runs as a single `apache/kafka:4.4.0` container in **KRaft mode** (no ZooKeeper) on `medicore-network`:

| Client runs… | Bootstrap server |
|---|---|
| In a container on `medicore-network` | `kafka:9092` |
| On your machine (`./mvnw spring-boot:run`, IDE tools) | `localhost:9094` |

---

## Services

| Service | Responsibility | Exposes | Data store | Default port* |
|---|---|---|---|---|
| **api-gateway** | Single entry point; routing and JWT validation | REST | – | `4004` |
| **auth-service** | User login, JWT issuing and validation | REST | PostgreSQL (`auth-db`) | `4005` |
| **patient-service** | Patient CRUD; publishes patient events; calls billing | REST, gRPC client, Kafka producer | PostgreSQL (`patient-db`) | `4000` |
| **appointment-service** | Books and manages appointments; bills them via billing | REST, gRPC client | – | – |
| **billing-service** | Creates and manages billing accounts | gRPC server (called by patient and appointment) | – | `4001` (HTTP), `9001` (gRPC) |
| **analytics-service** | Stores anonymised patient events; serves dashboard statistics | Kafka consumer, REST | PostgreSQL (`analytics-db`) | `4002` |
| **notification-service** | Emails patients on patient events (Mailpit locally, Amazon SES on AWS) | Kafka consumer, SMTP | – | `4003` |

<sub>* Planned defaults. They may change as services are implemented.</sub>

---

## Communication Patterns

### 1. Synchronous: REST through the API Gateway
1. The client sends `POST /auth/login` and receives a **JWT**.
2. Later requests include the header `Authorization: Bearer <token>`.
3. The gateway checks the token with the auth service, then forwards the request to the target service.

### 2. Synchronous: gRPC (Patient and Appointment → Billing)
The contract is defined in `billing_service.proto`. `patient-service` (on patient creation) and `appointment-service` (on booking) call `billing-service` over gRPC. See [gRPC Architecture](#grpc-architecture) for the diagram and the full contract.

### 3. Asynchronous: Kafka events
`patient-service` publishes a `PatientEvent` (serialised with Protobuf) to the `patient` topic. `analytics-service` and `notification-service` each consume it independently, in their own consumer groups. See [Kafka Architecture](#kafka-architecture-event-driven) for the diagram and details.

---

## Project Structure

```
MediCore/
├── api-gateway/              # Spring Cloud Gateway
├── auth-service/             # Authentication & JWT
├── patient-service/          # Patient CRUD, gRPC client, Kafka producer
├── billing-service/          # gRPC server
├── analytics-service/        # Kafka consumer, dashboard statistics
├── notification-service/     # Kafka consumer, patient emails
├── infrastructure/           # AWS CDK (IaC) + LocalStack scripts
├── integration-tests/        # End-to-end tests (JUnit 5 + RestAssured)
├── docs/images/              # Architecture diagrams (SVG)
├── api-requests/             # .http files for manual API testing
├── grpc-requests/            # .http files for manual gRPC testing
├── docker-compose.yml        # Local development stack
└── README.md
```

---

## Getting Started

### Prerequisites

- **JDK 21**
- **Maven 3.9+** (or the bundled `./mvnw` wrapper)
- **Docker** and **Docker Compose**
- **AWS CLI** and **LocalStack** (for deployment testing only)
- An IDE such as IntelliJ IDEA

### Clone the repository

```bash
git clone https://github.com/tharushika0418/MediCore.git
cd MediCore
```

### Run the full stack locally

```bash
docker compose up --build
```

All client traffic goes through the API Gateway: `http://localhost:4004`.

### Run a single service (for development)

```bash
cd patient-service
./mvnw spring-boot:run
```

---

## Configuration

Each service is configured with environment variables, so no secrets are committed to the repository.

| Variable | Used by | Local (`./mvnw`) | Docker |
|---|---|---|---|
| `DB_URL` | patient | `jdbc:postgresql://localhost:5432/patient_db` | `jdbc:postgresql://patient-service-db:5432/patient_db` |
| `DB_USERNAME` | patient | `postgres` | `postgres` |
| `DB_PASSWORD` | patient | *(in `.env`, never commit)* | *(passed at runtime, never commit)* |
| `SQL_INIT_MODE` | patient | `always` (seed with `data.sql`) | `always` |
| `BILLING_SERVICE_ADDRESS` | patient | `localhost` | `billing-service` |
| `BILLING_SERVICE_GRPC_PORT` | patient | `9001` | `9001` |
| `KAFKA_BOOTSTRAP_SERVERS` | patient, analytics, notification | `localhost:9094` | `kafka:9092` |
| `MAIL_HOST` / `MAIL_PORT` | notification | `localhost` / `1025` | `mailpit` / `1025` |
| `JWT_SECRET` | auth *(planned)* | – | *(base64-encoded secret, never commit)* |
| `AUTH_SERVICE_URL` | api-gateway *(planned)* | – | `http://auth-service:4005` |

Without any of these, `patient-service` falls back to an in-memory H2 database and `localhost:9001` for billing.

> 💡 Keep local values in a `.env` file. It is listed in `.gitignore`.

---

## Testing

```bash
# Unit tests for a single service
cd patient-service && ./mvnw test

# Integration tests (the stack must be running)
cd integration-tests && ./mvnw test
```

---

## Deployment

The AWS infrastructure (VPC, ECS cluster, RDS, MSK, ALB) is defined as code with **AWS CDK** in `infrastructure/`.

### Local deployment with LocalStack

```bash
# 1. Start LocalStack
localstack start -d

# 2. Synthesise the CloudFormation template
cd infrastructure && ./mvnw compile exec:java

# 3. Deploy the stack to LocalStack
./localstack-deploy.sh
```

> **Status:** the CDK app synthesises a complete CloudFormation template (VPC, ECS Fargate, RDS, MSK, ALB, Secrets Manager). Deploying it to LocalStack requires a LocalStack plan that includes RDS, ECS, MSK and ELB; on the free tier those services are unavailable, so the stack has not been deployed yet. The same template can be deployed to a real AWS account (note that MSK, RDS and NAT gateways are billed hourly).

---

## API Overview

### API Documentation (OpenAPI / Swagger)

Each service generates its own API docs from the code with [springdoc-openapi](https://springdoc.org/), so the docs always match the implementation.

| What | URL (patient-service, local) |
|---|---|
| Swagger UI (interactive: try endpoints in the browser) | http://localhost:4000/swagger-ui.html |
| OpenAPI spec (JSON: import into Postman or generate clients) | http://localhost:4000/v3/api-docs |

> 💡 The spec path is `/v3/api-docs`, not `/v3/docs`. Other services use the same paths on their own ports.

### Endpoints

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| `POST` | `/auth/login` | Log in and receive a JWT | ❌ |
| `GET` | `/auth/validate` | Validate a token | ✅ |
| `GET` | `/api/patients` | List all patients | ✅ |
| `POST` | `/api/patients` | Create a patient (triggers billing and Kafka event) | ✅ |
| `PUT` | `/api/patients/{id}` | Update a patient | ✅ |
| `DELETE` | `/api/patients/{id}` | Delete a patient | ✅ |
| `GET` | `/api/analytics/summary` | Dashboard statistics (aggregates only, no personal data) | ✅ |

---

## Roadmap

- [ ] Patient Service: REST CRUD, validation, global exception handling
- [ ] OpenAPI documentation
- [ ] Dockerise services and PostgreSQL
- [ ] Billing Service: gRPC server and `billing_service.proto`
- [ ] Patient Service: gRPC client to Billing
- [ ] Kafka: patient event producer
- [ ] Analytics Service: Kafka consumer
- [ ] Analytics dashboard: anonymised event storage, summary API, frontend page
- [ ] Notification Service: Kafka consumer, patient emails (Mailpit inbox at http://localhost:8025)
- [ ] Auth Service: JWT issuing and validation
- [ ] API Gateway: routing and JWT filter
- [ ] Integration tests
- [ ] AWS CDK infrastructure and LocalStack deployment
- [ ] CI pipeline (GitHub Actions)

---

## Contributing

This project follows common industry Git practices.

### Branch naming

```
<type>/<short-kebab-case-description>
```

| Type | Use for | Example |
|---|---|---|
| `feature/` | New functionality | `feature/patient-service-crud` |
| `fix/` | Bug fixes | `fix/patient-email-validation` |
| `docs/` | Documentation only | `docs/add-project-readme` |
| `chore/` | Build, tooling, config | `chore/add-gitignore` |
| `refactor/` | Code changes with no behaviour change | `refactor/billing-grpc-client` |
| `test/` | Adding or updating tests | `test/patient-integration-tests` |
| `ci/` | CI/CD pipelines | `ci/github-actions-build` |

### Commit messages ([Conventional Commits](https://www.conventionalcommits.org/))

```
<type>(<scope>): <short summary>

feat(patient): add create patient endpoint
fix(billing): handle null patient id in gRPC request
docs(readme): add architecture diagrams
```

### Workflow

1. Branch off `main` using the naming convention above.
2. Make small, focused commits.
3. Open a Pull Request into `main`.
4. Merge after review and passing checks (squash merge preferred).

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
