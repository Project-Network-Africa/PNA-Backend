# PN Africa Backend

PN Africa Backend is the NestJS API platform for Project Network Africa. It supports applicant admissions and payments, authenticated applicant and mentor portals, real-time team chat, and administrative operations for cohorts, users, projects, content, analytics, and payments.

**Base URL (local):** `http://localhost:3300`  
**Interactive Swagger API:** `http://localhost:3300/api/docs`  
**Live website:** https://www.pnafrica.com

## Table of Contents

- [Visuals and Demo](#visuals-and-demo)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [Configuration](#configuration)
- [Usage](#usage)
- [API Documentation](#api-documentation)
- [License](#license)
- [Contributing](#contributing)
- [Author and Support](#author-and-support)

## Visuals and Demo

No product screenshots are currently stored in this repository. The available demos are:

- **Swagger UI:** start the server and open `http://localhost:3300/api/docs`
- **Live platform:** https://www.pnafrica.com
- **Health/demo route:** `GET /` returns `Hello World!`
- **WebSocket team chat:** Socket.IO endpoint on the API origin

## Tech Stack

| Area | Technology |
|---|---|
| Runtime | Node.js, TypeScript |
| API framework | NestJS 12 |
| Validation | class-validator, class-transformer |
| Database and auth | Supabase |
| API documentation | Swagger/OpenAPI |
| Email | Resend |
| Payments | Paystack, Nestuge |
| Real-time messaging | Socket.IO |
| HTTP client | Axios |
| Testing | Vitest, Supertest |
| Linting/formatting | Oxlint, Prettier |

## Installation

### Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project
- Resend, Paystack, and/or Nestuge credentials as needed

### Setup

```bash
git clone https://github.com/Project-Network-Africa/PNA-Backend.git
cd PNA-Backend
npm install
cp .env.example .env
```

Update `.env` before starting the application. See [Configuration](#configuration).

```bash
# Development with file watching
npm run start:dev

# Standard development start
npm run start

# Production build
npm run build
npm run start:prod
```

The server uses port `3300` by default.

## Configuration

The API loads environment variables through `@nestjs/config`.

| Variable | Required | Purpose | Example/default |
|---|---:|---|---|
| `PORT` | No | HTTP port | `3300` |
| `NODE_ENV` | No | Runtime environment | `development` |
| `BACKEND_URL` | For email links | Public backend URL | `http://localhost:3300` |
| `FRONTEND_URL` | No | Public frontend URL | `http://localhost:3000` |
| `FRONTEND_PORTAL_URL` | No | Applicant/mentor portal registration URL | `https://app.pnafrica.com/register` |
| `CORS_ORIGINS` | Production | Comma-separated allowed origins | `http://localhost:3000,https://www.pnafrica.com` |
| `SUPABASE_URL` | Yes | Supabase project URL | |
| `SUPABASE_KEY` | Applicant flows | Supabase public/anon key | |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side Supabase access | |
| `SUPABASE_JWT_SECRET` | Optional | Supabase JWT verification secret | |
| `JWT_SECRET` | Production | Custom JWT signing secret | |
| `JWT_EXPIRATION` | No | JWT lifetime | `7d` |
| `ADMIN_EMAILS` | Admin login | Comma-separated administrator emails | |
| `RESEND_API_KEY` | Email | Resend API key | |
| `EMAIL_FROM` | No | Sender address | `noreply@pnafrica.com` |
| `PAYSTACK_SECRET_KEY` | Paystack | Paystack server secret | |
| `PAYSTACK_PUBLIC_KEY` | Paystack | Paystack browser/public key | |
| `NESTUGE_API_KEY` | Nestuge | Nestuge API key | |
| `NESTUGE_CHECKOUT_URL` | No | Nestuge checkout base URL | `https://nestuge.com/pay/pnafrica` |
| `PAYMENT_CURRENCY` | No | Payment currency | `NGN` |
| `EARLY_BIRD_PRICE` | No | Early-bird application fee | `100000` |
| `NORMAL_PRICE` | No | Standard application fee | `150000` |
| `EARLY_BIRD_DEADLINE` | No | Early-bird cutoff date | `2026-12-03` |
| `APPLICATION_START_DATE` | No | Application window start | `2026-11-19` |
| `APPLICATION_END_DATE` | No | Application window end | `2027-01-03` |
| `APPLICANT_COHORT_GROUP_LINK` | Optional | Cohort group link sent to accepted applicants | |
| `MENTOR_COHORT_GROUP_LINK` | Optional | Cohort group link sent to accepted mentors | |

### CORS

Set exact frontend origins:

```env
CORS_ORIGINS=http://localhost:3000,https://your-frontend.example
```

Do not include paths or trailing slashes. If unset, the API allows `*` origins with non-credentialed CORS behavior.

### Security Notes

- Use a long random `JWT_SECRET` in production.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, payment secrets, or `RESEND_API_KEY` to a browser.
- Bearer endpoints require `Authorization: Bearer <JWT>`.
- Validation is global, with unknown properties rejected and values transformed.

## Usage

### Start and inspect

```bash
npm run start:dev
curl http://localhost:3300/
```

Expected response:

```text
Hello World!
```

Open `http://localhost:3300/api/docs` for the generated schema, request bodies, bearer-auth configuration, and response definitions.

### Authenticated request

```bash
curl -H "Authorization: Bearer YOUR_JWT" \
  http://localhost:3300/applicant/dashboard
```

### Run checks

```bash
npm run test
npm run test:e2e
npm run test:cov
npm run lint
npm run format
```

## API Documentation

All routes below are relative to the base URL. `GET /` is public. Unless otherwise stated, state-changing routes validate a JSON body and return a JSON object or array. Swagger is authoritative for the complete generated schemas:

**http://localhost:3300/api/docs**

### Response conventions

| Status | Meaning |
|---|---|
| `200` | Request succeeded |
| `201` | Resource/action created or submitted |
| `400` | Invalid or missing JSON fields |
| `401` | Missing or invalid bearer JWT |
| `403` | Authenticated user lacks the required role |
| `404` | Resource or recipient was not found |
| `409` | State conflict, duplicate record, or unsupported transition |

Validation failures use NestJS HTTP JSON responses. Supabase/provider and application errors are returned with an appropriate HTTP status and a JSON `message` field where applicable.

### General

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/` | None | `200` text: `"Hello World!"` |

### Authentication

| Method | URL | Payload | Success response |
|---|---|---|---|
| `POST` | `/auth/admin/login` | `{ "email": "ceo@pnafrica.com" }` | `200` result describing whether a verification email was sent |
| `GET` | `/auth/admin/verify?token={token}` | Query: `token` | `302` redirect to the configured PN Africa admin dashboard |
| `POST` | `/auth/mentor/apply` | `{ "firstName", "lastName", "email", "phoneNumber", "country", "profession", "yearsOfExperience", "weeklyAvailabilityHours", optional "state", "linkedinLink", "portfolioLink", "resumeUrl", "bio" }` | `201` mentor application confirmation |
| `POST` | `/auth/register` | `{ "email": "jane.doe@example.com", "password": "StrongPass@2026", "confirmPassword": "StrongPass@2026" }` | `201` created/accepted-account session data |
| `POST` | `/auth/login` | `{ "email": "jane.doe@example.com", "password": "StrongPass@2026" }` | `200` `{ access_token, role, profile }`-style session result |
| `POST` | `/auth/forgot-password` | `{ "email": "jane.doe@example.com" }` | `200` password-reset email status |
| `POST` | `/auth/reset-password` | `{ "token", "email", "password", "confirmPassword" }` | `200` password reset confirmation |
| `GET` | `/auth/refresh` | Bearer JWT | `200` latest profile, role, and refreshed session metadata |

Passwords and confirmation passwords must each be at least 8 characters.

### Applicant Admissions

Application stage 1 personal fields are optional so save-and-exit is possible. Stage 3 uses multipart form data.

| Method | URL | Payload | Success response |
|---|---|---|---|
| `POST` | `/applications/stage-1-personal` | Optional `{ "firstName", "lastName", "email", "phoneNumber", "country", "applicationId" }` | `200/201` application ID and stage state |
| `GET` | `/applications/stage-2-options` | None | `200` available tracks and cohorts |
| `PUT` | `/applications/:id/stage-2-program` | `{ "track": "BACKEND_DEVELOPER", "cohortName": "Cohort 4 - March, 2027", "cohortId": "cohort-uuid-123" }` | `200` updated stage 2 record |
| `PUT` | `/applications/:id/stage-3-experience` | `multipart/form-data`: `experienceLevel`, `whyJoin`, optional `portfolioLink`, `linkedinLink`, `resume` PDF/DOC/DOCX max 5 MB | `200` saved experience and uploaded resume URL |
| `GET` | `/applications/:id/stage-4-summary` | None | `200` application review, cohort fee, currency, and available gateways |
| `POST` | `/applications/:id/stage-4-initialize-payment` | `{ "paymentMethod": "Paystack", "callbackUrl": "https://pnafrica.com/apply/callback" }` | `200` checkout URL/reference/public key data |
| `POST` | `/applications/:id/stage-4-verify-submit` | `{ "paymentMethod": "Paystack", "transactionReference": "PSK_ref_123456789" }` | `200` submitted application and `#PNA` reference code |
| `POST` | `/applications/admin/review` | `{ "applicantId": "app-uuid-123", "status": "Accepted" }`; `status` may be `Accepted` or `Rejected` | `200` admission decision and portal-link status |
| `GET` | `/applications/status` | None | `200` application open/closed state, early-bird status, and pricing |

Experience levels: `Beginner`, `Some Experience`, `Experienced`. Tracks: `PRODUCT_DESIGNER`, `FRONTEND_DEVELOPER`, `BACKEND_DEVELOPER`, `PRODUCT_MANAGER`, `BUSINESS_ANALYST`, `PROJECT_COORDINATOR`, `PROJECT_MANAGER`.

### Applicant Portal

Most applicant routes accept JWT bearer authentication and resolve the user ID from the token. They may also accept `user-id` for compatibility in the current implementation.

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/applicant/dashboard` | None | Profile, mentor, team, tasks, notifications, project, and progress |
| `GET` | `/applicant/status` | None | Application stage and onboarding visibility |
| `GET` | `/applicant/profile` | None | Profile, skills, links, resume, and edit URL |
| `PATCH` | `/applicant/profile` | Optional `{ profession, bio, skills, portfolioLink, resumeFileUrl, linkedinProfile }` | Updated profile |
| `GET` | `/applicant/projects` | None | Applicant project array |
| `GET` | `/applicant/projects/:id` | None | Project detail, deliverables, teammates, and feedback |
| `GET` | `/applicant/cohort/overview` | None | Cohort progress, curriculum, weeks, and mentors |
| `GET` | `/applicant/team/workspace` | None | Team members and shared files |
| `POST` | `/applicant/team/files` | Team file DTO with file metadata | `201` shared-file result |
| `GET` | `/applicant/mentorship` | None | Mentor, session history, and mentor notes |
| `POST` | `/applicant/mentorship/rating` | `{ "mentorId", "rating": 1-5 }` | `201/200` mentor rating |
| `GET` | `/applicant/payments` | None | Outstanding balance, fee, methods, and history |
| `POST` | `/applicant/payments/pay` | `{ "amount": 45000, "paymentMethod": "Paystack", "cardDetails": { "cardNumber", "expiry", "cvc" } }` | `201` payment result |
| `GET` | `/applicant/payments/confirmation/:paymentId` | None | Receipt, transaction ID, date, amount, method, status |
| `GET` | `/applicant/resources?search={term}` | Query `search` optional | Learning-resource array |
| `GET` | `/applicant/notifications` | None | Notification array |
| `GET` | `/applicant/settings` | None | Applicant settings and preference state |
| `PATCH` | `/applicant/settings` | Optional first/last name, email, and notification/privacy booleans | Updated settings |
| `POST` | `/applicant/settings/download-data` | None | Data export package |
| `POST` | `/applicant/settings/request-deletion` | None | Deletion request confirmation |
| `GET` | `/applicant/settings/privacy-policy` | None | Privacy-policy content |
| `GET` | `/applicant/profile/edit` | None | Editable personal fields and read-only email/programme |
| `PATCH` | `/applicant/profile/edit` | Edit-profile DTO fields | Updated edit-profile data |
| `GET` | `/applicant/onboarding/checklist` | None | Checklist progress and timestamps |
| `GET` | `/applicant/mentorship/schedule` | None | Profile and mentor availability slots |
| `POST` | `/applicant/mentorship/schedule/confirm` | `{ "slotId": "slot-uuid-999", "sessionTitle": "Portfolio & Code Review" }` | `201` booking and Google Meet details |
| `POST` | `/applicant/settings/deactivate` | None | `{ "popupMessage": "Your account has been deactivated", "isActive": false }` |
| `GET` | `/applicant/messages` | None | Conversation list |
| `GET` | `/applicant/messages/:recipientId` | Recipient UUID | Chat history and recipient details |
| `POST` | `/applicant/messages` | `{ "recipientId": "user-uuid-456", "message": "Sounds good!" }` | `201` sent-message result |
| `GET` | `/applicant/calendar` | None | Events, sessions, deadlines, and payments |
| `GET` | `/applicant/achievements` | None | Earned badges and certificate status |
| `GET` | `/applicant/referrals` | None | Referral link, reward progress, and invite list |
| `POST` | `/applicant/referrals/invite` | `{ "email": "friend@example.com" }` | `201` referral invitation status |
| `GET` | `/applicant/support` | None | FAQs and support tickets |
| `POST` | `/applicant/support/tickets` | `{ "subject", "message" }` | `201` support ticket |

### Mentor Portal

Mentor routes require a valid JWT and mentor role.

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/mentor/dashboard` | None | Mentee count, reviews, meetings, response rate, activity |
| `GET` | `/mentor/notifications` | None | Latest 50 notifications and unread count |
| `GET` | `/mentor/mentees?status=on_track|needs_attention` | Optional query `status` | Assigned mentee table |
| `GET` | `/mentor/mentees/:menteeId` | Mentee UUID | Profile, progress, projects, and notes |
| `GET` | `/mentor/analytics` | None | Completion, satisfaction, response, and progress analytics |
| `GET` | `/mentor/reviews` | None | Pending submission queue |
| `GET` | `/mentor/reviews/:submissionId` | Submission UUID | Submission detail and review criteria |
| `POST` | `/mentor/reviews/:submissionId` | `{ "decision": "approve", "criteria": ["Meets brief"], "feedback": "Optional feedback" }` or `{ "decision": "request_changes", "feedback": "Required detail" }` | Approval/change result |
| `GET` | `/mentor/feedback` | None | Feedback history |
| `POST` | `/mentor/feedback` | `{ "menteeId": "user-uuid-101", "note": "Keep up consistent commits." }` | `201` feedback result |
| `POST` | `/mentor/sessions` | `{ "menteeId", "sessionTitle", "sessionDate": "2026-11-20T15:00:00.000Z", "meetingLink": "https://meet.google.com/..." }` | `201` scheduled session |
| `GET` | `/mentor/calendar` | None | Sorted meetings, review due dates, and events |
| `GET` | `/mentor/availability` | None | Weekly office hours and capacity |
| `PUT` | `/mentor/availability` | `{ "days": [{ "day": 1, "enabled": true, "startTime": "14:00", "endTime": "16:00" }] }` | Saved weekly availability |
| `GET` | `/mentor/broadcasts` | None | Broadcast history and assigned mentee count |
| `POST` | `/mentor/broadcasts` | `{ "message": "Reminder: cohort town hall is Friday." }` | `201` broadcast delivery result |
| `GET` | `/mentor/resources` | None | Resources grouped by category |
| `GET` | `/mentor/settings` | None | Read-only email and mentor settings |
| `PATCH` | `/mentor/settings` | Optional `{ "fullName", "weeklyCapacity": 10, "showProfileToMentees": true }` | Updated settings |
| `POST` | `/mentor/settings/download-data` | None | Mentor data export |

### Admin Portal

Admin routes expose management operations. The current controller is a protected application surface and should be called through an authenticated admin frontend/session.

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/dashboard` | Query filters from `AdminDashboardQueryDto` | Metrics, funnel, urgent actions, health, capacity, employers, payments, alerts, audit logs |
| `GET` | `/admin/dashboard/export` | Dashboard query filters | `text/csv` dashboard report |
| `POST` | `/admin/cohorts` | `CreateCohortDto` or `CreateAdminCohortPageDto` fields | `201` created cohort |
| `POST` | `/admin/mentors/invite` | Mentor invitation DTO | `201` invitation result |
| `POST` | `/admin/content/publish` | `{ title, content, type/status fields }` as `PublishContentDto` | `201` published CMS content |
| `PATCH` | `/admin/urgent-actions/:category/:id` | Query/body `status`: `Approved`, `Verified`, `Rejected`, or `Resolved` | Resolved urgent action |

#### Admin Applicants

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/applicants` | Applicant query DTO filters | Applicant metrics and rows |
| `GET` | `/admin/applicants/export` | Applicant query DTO filters | CSV applicant export |
| `PATCH` | `/admin/applicants/:id/assign-mentor` | `AssignApplicantMentorDto` | Assigned mentor |
| `PATCH` | `/admin/applicants/:id/resolve-risk` | `ResolveApplicantRiskDto` | Resolved risk state |
| `GET` | `/admin/applicants/:id/detail` | None | Full applicant detail |
| `GET` | `/admin/applicants/:id/audit-log` | None | Applicant audit history |
| `POST` | `/admin/applicants/:id/approve` | `ApproveApplicantsDto` | Approved applicant/onboarding state |
| `POST` | `/admin/applicants/:id/reject` | `RejectApplicantsDto` | Rejected applicant state |
| `POST` | `/admin/applicants/:id/assign-mentor` | `AssignApplicantsMentorDto` | Assigned mentor |

#### Admin Mentors

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/mentors` | Mentor query DTO filters | Mentor metrics and rows |
| `GET` | `/admin/mentors/export` | Mentor query DTO filters | CSV mentor export |
| `GET` | `/admin/mentors/:id` | None | Mentor summary/detail |
| `POST` | `/admin/mentors/:id/reviews/:submissionId` | `{ "status": "Reviewed", "reviewFeedback": "..." }` | Reviewed/validated submission |
| `POST` | `/admin/mentors/:id/contact` | `ContactMentorDto` | Notification/email result |
| `GET` | `/admin/mentors/:id/detail` | None | Full mentor detail |
| `GET` | `/admin/mentors/:id/audit-log` | None | Mentor audit history |
| `POST` | `/admin/mentors/:id/message` | `MessageMentorDetailDto` | Contact result |
| `PATCH` | `/admin/mentors/:id/profile` | `EditMentorDetailDto` | Updated mentor profile |
| `POST` | `/admin/mentors/:id/suspend` | `SuspendMentorDetailDto` | Suspension status |

#### Admin Users

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/users` | `AdminUsersQueryDto` | Metrics, filters, and user rows |
| `POST` | `/admin/users` | `CreateAdminUserDto` | `201` created user |
| `POST` | `/admin/users/bulk-action` | `BulkUsersActionDto` | Bulk action summary |
| `GET` | `/admin/users/:id` | None | User detail and permissions |
| `PATCH` | `/admin/users/:id` | `ManageAdminUserDto` | Updated role/status |

#### Admin Projects

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/projects` | `AdminProjectsQueryDto` | Project metrics and rows |
| `POST` | `/admin/projects` | `CreateAdminProjectDto` | `201` created project |
| `GET` | `/admin/projects/export` | `AdminProjectsQueryDto` | CSV project export |
| `GET` | `/admin/projects/:id/detail` | None | Full project detail |
| `PATCH` | `/admin/projects/:id/review` | `ReviewAdminProjectDto` | Review/approval result |

#### Admin Cohorts

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/cohorts` | `AdminCohortsQueryDto` | Cohort metrics and rows |
| `POST` | `/admin/cohorts` | `CreateAdminCohortPageDto` | `201` created cohort |
| `GET` | `/admin/cohorts/export` | `AdminCohortsQueryDto` | CSV cohort export |
| `GET` | `/admin/cohorts/:id` | None | Cohort detail, learners, projects, curriculum |
| `PATCH` | `/admin/cohorts/:id` | `UpdateAdminCohortPageDto` | Updated cohort |

#### Admin Content

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/content` | `AdminContentQueryDto` | Content metrics, controls, and rows |
| `POST` | `/admin/content` | `CreateAdminContentDto` | `201` created content |
| `POST` | `/admin/content/bulk-action` | `BulkContentActionDto` | Bulk content action summary |
| `GET` | `/admin/content/:id` | None | Full content item |
| `PATCH` | `/admin/content/:id` | `UpdateAdminContentDto` | Updated content item |

#### Admin Analytics and Payments

| Method | URL | Payload | Success response |
|---|---|---|---|
| `GET` | `/admin/analytics` | `AdminAnalyticsQueryDto` | Funnel, revenue, cohort/mentor/employer analytics |
| `GET` | `/admin/payments/:id/detail` | None | Full payment detail |

### Real-time Team Chat

The Socket.IO server is available on the same API origin.

| Event | Payload | Server response |
|---|---|---|
| `joinTeamRoom` | `{ "teamId": "team-uuid" }` | `joinedRoom: { "message": "Successfully joined team room: team_<id>" }` |
| `sendTeamMessage` | `{ "teamId", "senderName", "message" }` | Broadcast `receiveTeamMessage: { senderName, message, timestamp }` |

Example JavaScript client:

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3300');

socket.emit('joinTeamRoom', { teamId: 'team-uuid' });
socket.on('joinedRoom', console.log);
socket.emit('sendTeamMessage', {
  teamId: 'team-uuid',
  senderName: 'John Doe',
  message: 'Hello team',
});
socket.on('receiveTeamMessage', console.log);
```

### Complete DTO reference

The source of truth for fields, enums, minimum lengths, and Swagger examples is under [`src/modules/`](src/modules). Key DTO locations include:

- [`Auth DTOs`](src/modules/auth/dto/auth.dto.ts)
- [`Application DTOs`](src/modules/application/dto/application.dto.ts)
- [`Applicant DTOs`](src/modules/applicant/dto)
- [`Mentor DTOs`](src/modules/mentor/dto)
- [`Admin DTOs`](src/modules/admin/dto)

## License

The npm package is declared with `"license": "UNLICENSED"` and no license file is included in the repository. Therefore, no permission is granted to redistribute or reuse the project outside the rights held by Project Network Africa.

## Contributing

1. Fork the repository and create a focused branch:
   ```bash
   git checkout -b feature/your-change
   ```
2. Keep changes within the existing NestJS module/DTO/service pattern.
3. Run formatting and validation:
   ```bash
   npm run format
   npm run lint
   npm run test
   npm run test:e2e
   npm run build
   ```
4. Do not commit `.env`, credentials, or Supabase service keys.
5. Open a pull request with the motivation, implementation summary, test evidence, and API/Swagger updates when routes change.

## Author and Support

- **Organization:** Project Network Africa
- **Repository:** https://github.com/Project-Network-Africa/PNA-Backend
- **Website:** https://www.pnafrica.com
- **Support email:** pna-report@googlegroups.com
- **Project email:** projectnetworkafrica@gmail.com
- **Issues:** https://github.com/Project-Network-Africa/PNA-Backend/issues

For deployment or API incidents, include the route, HTTP method, environment, request ID (if available), sanitized payload, response status, and reproduction steps. Never include passwords, tokens, payment keys, or Supabase secrets in support requests.
