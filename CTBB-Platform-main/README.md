# Campus Textbook Bulletin Board (CTBB)

A web-based campus platform that helps students publish, discover, and manage used textbook listings. Students can act as buyers, sellers, or both. Listings are classified as Sell, Buy, or Trade.

> **Status:** Version 1.0 - In Development
> **Document Reference:** CTBB Software Requirements Specification (SRS) v1.0 - APPROVED

---

## Project Overview

CTBB centralises textbook offers and requests that are currently scattered across personal contacts, informal groups, and separate platforms. It provides:

- A single location for textbook listings.
- Discovery through listing-type filters (Sell / Buy / Trade).
- Student account registration, login, and personal listing management.
- Contact information display so buyers can reach sellers outside the platform.
- Feedback submission and an authorised Admin review area.

---

## In-Scope Features (Version 1)

| ID | Feature |
|----|---------|
| FR-01 - FR-02 | Student registration with validation |
| FR-03 - FR-06 | Login, authentication, logout |
| FR-07 - FR-10 | Create, validate, and publish textbook listings |
| FR-11 - FR-14 | Browse and filter listings by Sell / Buy / Trade |
| FR-15 - FR-17 | View and delete personal listings |
| FR-18 | Display contact information |
| FR-19 | Submit feedback |
| FR-20 - FR-22 | Admin login and feedback review |

**Out of scope (V1):** In-platform chat, online payments, image uploads, general search bar, listing editing, multi-campus support, analytics.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML, CSS, JavaScript |
| Backend | Supabase Auth and PostgREST |
| Database | Supabase (listings table; schema and access policies configured in Supabase) |
| Hosting | Free-tier hosting (target cost: $0 - NFR-15) |
| Tooling | VS Code, Git, browser dev tools |

> **Note:** The SRS requires a shared backend/database so accounts and listings are accessible across multiple users and devices.

## Supabase Setup

The browser app initializes Supabase in `frontend/supabase.js`. Set the project
URL and **publishable/anon key** there; never put a service-role key in frontend
code. The login and registration pages use Supabase Auth. Listing creation and
browsing use the `listings` table.

The frontend expects these `listings` columns:

- `title`, `author`, `condition`, `listing_type`, `contact_info`, and
  `description` (text)
- `price` (nullable numeric)
- `id` (primary key used to delete a specific listing)
- `user_id` (UUID for the owning Supabase Auth user)

The browse page expects `listing_type` values `sell`, `buy`, or `trade`.
Configure the table's column names and types to match this contract. Listing
prices are displayed in Nigerian naira; a price is required for Sell listings
and optional for Buy or Trade listings.

The feedback form expects a `feedback` table with `id` (primary key),
`message` (text), `user_id` (UUID), and optionally `created_at` (timestamp).

Enable Row Level Security in Supabase and configure policies that allow public
listing reads, authenticated listing inserts only when `user_id = auth.uid()`,
and listing deletes only when the row's `user_id = auth.uid()`. Feedback
inserts should require `user_id = auth.uid()`; feedback reads and deletes must
be restricted to the administrator. The browser's `admin@gmail.com` email check
is not a security boundary: enforce the administrator condition in database
policies as well. Frontend route checks and filters are for user experience and
do not replace database authorization.

The listing form inserts a row and returns to the Browse page. The Browse page
loads rows from Supabase and applies the type filters in the browser. My
Listings shows and allows deletion of the active user's own listings. Signed-in
students can submit feedback, and the admin dashboard can review and delete it
when the Supabase policies permit those operations. Listing editing is not
implemented.

---

## Getting Started

```bash
# Clone the repository
git clone https://github.com/davidarowosegbe59-tech/CTBB-Platform.git
cd CTBB-Platform

# Open the frontend
# Simply open frontend/index.html in your browser, or use the VS Code Live Server extension.
