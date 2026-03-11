# ReqFlow — Office Requisition & Approval System

A full-stack office procurement workflow built with **Next.js 15**, **Clerk**, and **Supabase**. Employees submit purchase requests that travel through a two-stage approval pipeline before the purchase is authorised.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Role Hierarchy](#role-hierarchy)
- [Approval Pipeline](#approval-pipeline)
- [Project Structure](#project-structure)
- [Database Schema](#database-schema)
- [API Reference](#api-reference)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Authentication & Authorisation](#authentication--authorisation)
- [Clerk Webhook Setup](#clerk-webhook-setup)

---

## Overview

ReqFlow replaces ad-hoc email chains for office purchase approvals with a structured, role-gated workflow. Each requisition passes through two approval stages before the requester is authorised to make the purchase.

**Key features:**

- Role-aware sidebar navigation (nav items change per role)
- Two-stage approval pipeline with per-stage notes
- Live pending-count badges for approvers
- Full rejection support at any open stage with mandatory reason
- Server-side role enforcement on every API route — client UI is display-only
- Mobile-responsive sidebar with slide-in drawer

---

## Tech Stack

| Layer          | Technology                                                             |
| -------------- | ---------------------------------------------------------------------- |
| Framework      | Next.js 15 (App Router, TypeScript)                                    |
| Authentication | Clerk (JWT sessions, webhooks, `publicMetadata` for roles)             |
| Database       | Supabase (PostgreSQL via service role client)                          |
| Styling        | Tailwind CSS                                                           |
| Role utilities | Custom `checkRole` / `checkAnyRole` helpers reading session JWT claims |

---

## Role Hierarchy

There are four roles, defined in `types/globals.d.ts`:

```typescript
type Roles = "admin" | "manager" | "assistant_manager" | "user";
```

| Role                | Permissions                                      |
| ------------------- | ------------------------------------------------ |
| `user`              | Create requisitions, view own requisitions       |
| `assistant_manager` | View all requisitions, approve/reject at Stage 1 |
| `manager`           | View all requisitions, approve/reject at Stage 2 |
| `admin`             | All of the above — can act at any stage          |

Roles are stored in **Clerk's `publicMetadata`** and synced to Supabase on every `user.created` / `user.updated` webhook event. They are embedded in the session JWT so role checks are instant (no extra DB query needed on each request).

---

## Approval Pipeline

```
User                Assistant Manager         Manager             User
 │                        │                      │                 │
 │  Creates requisition   │                      │                 │
 │ ─────────────────────► │                      │                 │
 │                        │  Approves (Stage 1)  │                 │
 │                        │ ────────────────────►│                 │
 │                        │                      │ Approves (Final)│
 │                        │                      │ ───────────────►│
 │                        │                      │                 │ May purchase
```

**Status values:**

| Status            | Meaning                                          |
| ----------------- | ------------------------------------------------ |
| `pending_am`      | Waiting for Assistant Manager review             |
| `pending_manager` | AM approved — waiting for Manager final sign-off |
| `approved`        | Fully approved — requester may purchase          |
| `rejected`        | Rejected at either stage (reason recorded)       |

Rejection can happen at any open stage. A mandatory rejection note is required. Once a requisition is `approved` or `rejected` it is finalised and cannot be acted on further.

---

## Project Structure

```
├── app/
│   ├── api/
│   │   └── requisitions/
│   │       ├── route.ts                  # GET list, POST create
│   │       ├── counts/route.ts           # GET dashboard counts
│   │       └── [id]/
│   │           ├── route.ts              # GET single
│   │           ├── approve-am/route.ts   # PATCH — Stage 1 approval
│   │           ├── approve-manager/route.ts  # PATCH — Stage 2 approval
│   │           └── reject/route.ts       # PATCH — reject at any stage
│   ├── api/webhooks/clerk/route.ts       # Clerk user sync webhook
│   ├── dashboard/page.tsx                # Role-aware dashboard
│   ├── requisitions/
│   │   ├── page.tsx                      # Requisitions list
│   │   ├── new/page.tsx                  # Create form
│   │   └── [id]/
│   │       ├── page.tsx                  # Detail + pipeline view
│   │       └── approval-actions.tsx      # Approve/reject client component
│   ├── sign-in/page.tsx
│   ├── sign-up/page.tsx
│   └── layout.tsx                        # Root layout — sidebar / no-sidebar switch
├── components/
│   ├── Sidebar.tsx                       # Server component — fetches role + user data
│   ├── SidebarNav.tsx                    # Client component — active links, mobile drawer
│   └── SignOutButton.tsx                 # Reusable sign-out button
├── lib/
│   ├── supabase.ts                       # Service role Supabase client (server-only)
│   ├── api.ts                            # Server-side fetch helpers for pages
│   ├── requisition-queries.ts            # Raw Supabase query functions (no auth)
│   └── webhook.ts                        # Svix signature verification + Clerk types
├── types/
│   ├── globals.d.ts                      # Roles type + CustomJwtSessionClaims
│   └── requisition.ts                    # Requisition types + STATUS_CONFIG
├── utils/
│   └── roles.ts                          # checkRole / checkAnyRole / getRole
└── middleware.ts                         # Clerk auth protection for all routes
```

---

## Database Schema

Run this in the Supabase SQL editor to set up the required tables.

```sql
-- Users table (populated via Clerk webhook)
create table public.users (
  id          uuid primary key default gen_random_uuid(),
  clerk_id    text not null unique,
  email       text not null,
  first_name  text,
  last_name   text,
  role        text not null default 'user',
  created_at  timestamptz default now()
);

-- Requisitions table
create table public.requisitions (
  id                    uuid primary key default gen_random_uuid(),
  created_by            text not null references public.users(clerk_id) on delete cascade,
  title                 text not null,
  description           text,
  amount                numeric(10, 2) not null check (amount > 0),
  status                text not null default 'pending_am'
                          check (status in ('pending_am', 'pending_manager', 'approved', 'rejected')),

  -- Stage 1 — Assistant Manager
  am_approved_by        text references public.users(clerk_id),
  am_approved_at        timestamptz,
  am_note               text,

  -- Stage 2 — Manager
  manager_approved_by   text references public.users(clerk_id),
  manager_approved_at   timestamptz,
  manager_note          text,

  -- Rejection
  rejected_by           text references public.users(clerk_id),
  rejected_at           timestamptz,
  rejection_note        text,

  created_at            timestamptz default now(),
  updated_at            timestamptz default now()
);

-- Auto-update updated_at
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_requisition_updated_at
  before update on public.requisitions
  for each row execute procedure public.handle_updated_at();

-- Indexes
create index idx_requisitions_created_by on public.requisitions(created_by);
create index idx_requisitions_status     on public.requisitions(status);
create index idx_requisitions_created_at on public.requisitions(created_at desc);
```

---

## API Reference

All routes require an authenticated Clerk session. Role enforcement happens server-side on every request.

### Requisitions

| Method  | Route                                   | Auth required                           | Description                                                   |
| ------- | --------------------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| `GET`   | `/api/requisitions`                     | Any role                                | Returns own requisitions for `user`, all for privileged roles |
| `POST`  | `/api/requisitions`                     | Any role                                | Create a new requisition                                      |
| `GET`   | `/api/requisitions/counts`              | Any role                                | Returns status counts for the dashboard                       |
| `GET`   | `/api/requisitions/:id`                 | Any role                                | Get single requisition (users restricted to own)              |
| `PATCH` | `/api/requisitions/:id/approve-am`      | `assistant_manager`, `admin`            | Approve Stage 1 — moves to `pending_manager`                  |
| `PATCH` | `/api/requisitions/:id/approve-manager` | `manager`, `admin`                      | Approve Stage 2 — moves to `approved`                         |
| `PATCH` | `/api/requisitions/:id/reject`          | `assistant_manager`, `manager`, `admin` | Reject at current open stage                                  |

### Webhooks

| Method | Route                 | Description                                                              |
| ------ | --------------------- | ------------------------------------------------------------------------ |
| `POST` | `/api/webhooks/clerk` | Clerk user sync — handles `user.created`, `user.updated`, `user.deleted` |

**Request body for approval routes:**

```json
{ "note": "Optional note for the record" }
```

**Request body for reject:**

```json
{ "note": "Required rejection reason" }
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Clerk](https://clerk.com) account
- A [Supabase](https://supabase.com) project

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/reqflow.git
cd reqflow

# Install dependencies
npm install

# Copy the environment template
cp .env.example .env.local
```

Fill in your environment variables (see [Environment Variables](#environment-variables)), run the database schema in Supabase, configure the Clerk webhook (see [Clerk Webhook Setup](#clerk-webhook-setup)), then start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

Create a `.env.local` file in the root of the project:

```env
# ── Clerk ────────────────────────────────────────────────────
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Redirect URLs after sign-in / sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard

# Webhook secret (from Clerk Dashboard → Webhooks)
CLERK_WEBHOOK_SECRET=whsec_...

# ── Supabase ─────────────────────────────────────────────────
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Never expose this to the browser

# ── App ──────────────────────────────────────────────────────
NEXT_PUBLIC_BASE_URL=http://localhost:3000   # Production: https://your-domain.com
```

> **Warning:** `SUPABASE_SERVICE_ROLE_KEY` bypasses Row Level Security. Never prefix it with `NEXT_PUBLIC_` and never import its client in any component.

---

## Authentication & Authorisation

Authentication is handled entirely by **Clerk**. Every protected route is guarded in `middleware.ts` using `clerkMiddleware`. The only public routes are `/sign-in`, `/sign-up`, and `/api/webhooks/clerk`.

**How roles flow through the system:**

1. A user signs up → `user.created` webhook fires
2. The webhook inserts the user into Supabase with `role: 'user'`
3. The webhook also writes `{ role: 'user' }` to Clerk's `publicMetadata`
4. An admin manually changes the role in the Clerk Dashboard
5. The `user.updated` webhook fires → Supabase is re-synced
6. On the next sign-in, the new role is embedded in the JWT session claims

**Reading the role in code:**

```typescript
// In a Server Component or API route
import { getRole, checkRole, checkAnyRole } from "@/utils/roles";

const role = await getRole(); // Roles | null
const isAdmin = await checkRole("admin"); // boolean
const canApprove = await checkAnyRole(["manager", "admin"]); // boolean
```

Roles are read from `sessionClaims.metadata.role` — the JWT is already in memory, so this is instant and requires no database query.

---

## Clerk Webhook Setup

The webhook keeps your Supabase `users` table in sync with Clerk whenever a user is created, updated, or deleted.

1. Go to **Clerk Dashboard → Webhooks → Add Endpoint**
2. Set the endpoint URL to `https://your-domain.com/api/webhooks/clerk`
3. Subscribe to these events: `user.created`, `user.updated`, `user.deleted`
4. Copy the **Signing Secret** and add it to your `.env.local` as `CLERK_WEBHOOK_SECRET`

For local development, use [ngrok](https://ngrok.com) or the [Clerk CLI](https://clerk.com/docs/testing/webhooks) to tunnel webhook events to your local server:

```bash
npx ngrok http 3000
# Use the generated https URL as your webhook endpoint in Clerk Dashboard
```

---

## Assigning Roles

Roles are assigned manually via the Clerk Dashboard:

1. Go to **Clerk Dashboard → Users**
2. Select a user → **Metadata** tab → **Public**
3. Set the JSON value:

```json
{ "role": "assistant_manager" }
```

Valid values: `"user"` · `"assistant_manager"` · `"manager"` · `"admin"`

The `user.updated` webhook fires automatically, syncing the role change to Supabase.
