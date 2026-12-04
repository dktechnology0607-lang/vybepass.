# VYBEPASS — Every Event. One Pass. Infinite Experiences.

**Owner:** Apex Technical Solutionz  
**Category:** Commercial Event Technology Platform, Digital Passes & College Ecosystem

## Architecture Overview

1. **Live Full-Stack Web Application (Root: `server.ts` + `src/`)**
   - **Frontend:** React 19, TypeScript, Tailwind CSS v4, Three.js WebGL 3D Brand Reveal, responsive Desktop Sidebar & Mobile Bottom Navigation.
   - **Backend:** Express REST API (`/api/v1/*`) with HMAC-SHA256 cryptographic QR pass signing, atomic inventory reservation with expiration lock, idempotent payment & webhook verification, RBAC role guards, and persistent storage.
2. **PostgreSQL + Prisma Schema (`prisma/schema.prisma`)**
   - Full relational blueprint covering Core Identity, Organizations, Venues, College & University Ecosystem (`Institution`, `InstitutionVerification`, `InstitutionDepartment`, `InstitutionMembership`, `StudentProfile`, `FacultyProfile`, `EventApproval`, `EventCoordinator`, `EventInvitation`, `InstitutionDomain`), Atomic Inventory, Orders, Razorpay Payments/Webhooks/Refunds, Cryptographic Passes, Check-Ins, and Audit Logs.
3. **Production Monorepo & Infrastructure**
   - `apps/api/`: NestJS modular monolith entrypoint & Swagger configuration.
   - `apps/mobile/`: Flutter + Riverpod + GoRouter cross-platform Android/iOS client.
   - `docker-compose.yml`: PostgreSQL 16 + Redis 7 + API container stack.
   - `.github/workflows/ci.yml`: Automated TypeScript, Vite, Prisma, and Flutter CI pipeline.

## Quick Start (Local Development)

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`.

### Verify Build & Type Safety

```bash
npm run lint
npm run build
```
