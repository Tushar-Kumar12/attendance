# School Attendance Manager

Lightweight, fast Next.js App Router application for managing classes, student rosters, date-wise attendance (IST / `Asia/Kolkata`), and one-click WhatsApp-ready Present/Absent lists.

## Tech Stack

- **Framework:** Next.js (App Router) + TypeScript
- **UI:** React + Tailwind CSS + Lucide Icons
- **Backend:** Next.js Route Handlers
- **Database:** MongoDB + Mongoose
- **Timezone:** `Asia/Kolkata` (IST)

## Environment Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Set your MongoDB connection string in `.env.local`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<dbname>?retryWrites=true&w=majority
   NEXT_PUBLIC_APP_NAME=School Attendance Manager
   ```

## Installation & Commands

```bash
npm install
npm run dev      # Start development server at http://localhost:3000
npm run build    # Production build
npm start        # Run production server
npm run lint     # Run ESLint
```

## API Endpoints

### Classes
- `GET /api/classes` — List classes with today's stats (`?q=` search, `?date=YYYY-MM-DD`)
- `POST /api/classes` — Create a class (duplicates prevented)
- `PUT /api/classes/[id]` — Rename a class
- `DELETE /api/classes/[id]` — Delete a class along with its students and attendance records

### Students
- `GET /api/students?classId=CLASS_ID` — List students sorted alphabetically
- `POST /api/students` — Add an individual student (`name`) or comma-separated batch (`bulkNames`)
- `PUT /api/students/[id]` — Rename a student
- `DELETE /api/students/[id]` — Delete a student and their attendance records

### Attendance
- `GET /api/attendance/[classId]?date=YYYY-MM-DD` — Load date-wise attendance sheet
- `POST /api/attendance/bulk` — Upsert one or more attendance statuses for a class/date
- `PUT /api/attendance/[id]` — Update a single attendance record by ID

## WhatsApp Message Format

```text
*Class 7A – Absent Students*

1. Nihal
2. Mayank
3. Aarav
```
