# Tatami

Tatami is a web app I am building for Brazilian jiu-jitsu students and their coaches. It gives an academy one place to keep its technique video library, take requests for new videos, and track each student's belt and stripes.

It has two parts:

- `frontend/` is the website, written in React with Vite.
- `backend/` is the server, written in Node.js with Express and SQLite.

## What works today

- Sign up with email verification codes, and log in with a password. Passwords are hashed with bcrypt and sessions use JSON Web Tokens.
- A profile with belt, stripes, academy and a profile photo, with a zoom and crop tool before saving.
- A video library with comments on each video.
- A requests board where students ask for techniques they want to see.
- A coach account that can upload (up to 500 MB), edit and delete videos and remove requests.
- Layouts for phone and desktop.

## Planned

- AI roll analysis: upload sparring or competition footage, mark key moments and get feedback. The screen exists in the app and is marked "Coming soon". The analysis itself is not built yet.

## Run it locally

You need Node.js 22 or newer.

```bash
# 1. Backend
cd backend
cp .env.example .env     # then fill in your own values
npm install
npm start                # runs on http://localhost:3001

# 2. Frontend (in a second terminal)
cd frontend
cp .env.example .env     # set VITE_COACH_EMAIL to the coach account's email
npm install
npm run dev
```

Verification emails are sent through Brevo's SMTP relay, so you need a free Brevo account and your own `EMAIL_USER` and `EMAIL_PASS` in `backend/.env`. No secrets, databases or uploaded files are stored in this repository.

## Tech

React 19, Vite, lucide-react, Express 5, node:sqlite, multer, bcryptjs, jsonwebtoken, nodemailer.
