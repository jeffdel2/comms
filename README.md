# Comms-A Application

A basic Express application with Auth0 OIDC authentication.

## Features

- Modern UI with Semantic UI
- Auth0 OIDC authentication
- Login and Sign Up functionality
- Responsive design

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure Auth0:
   - Create a `.env` file in the project root with the following:
     ```
     AUTH0_CLIENT_ID=your-actual-client-id-here
     AUTH0_ISSUER_BASE_URL=https://your-tenant.auth0.com
     SESSION_SECRET=your-long-random-secret-string-here
     BASE_URL=http://localhost:3000
     ```
   - Get your Auth0 credentials from your Auth0 dashboard:
     - **Client ID**: Found in your Auth0 Application settings
     - **Issuer Base URL**: Your Auth0 domain (format: `https://YOUR-TENANT.auth0.com`)
       - Do NOT include a trailing slash
       - Do NOT include `/authorize` or any path
       - Example: `https://dev-abc123.us.auth0.com`
   - Generate a secure random string for `SESSION_SECRET` (you can use: `openssl rand -hex 32`)
   - Update the `BASE_URL` if deploying to a different domain

3. Configure Auth0 Application:
   - In your Auth0 dashboard, set the following:
     - Allowed Callback URLs: `http://localhost:3000/callback`
     - Allowed Logout URLs: `http://localhost:3000`
     - Allowed Web Origins: `http://localhost:3000`

## Running the Application

Start the server:
```bash
node start
```

Or using npm:
```bash
npm start
```

The application will be available at `http://localhost:3000`

## Project Structure

```
comms-a/
├── server.js          # Express server with Auth0 configuration
├── public/
│   └── index.html     # Main landing page
├── package.json       # Dependencies and scripts
├── .env.example       # Environment variables template
└── README.md          # This file
```

## Routes

- `/` - Home page with login/signup buttons
- `/login` - Initiates Auth0 login flow
- `/signup` - Initiates Auth0 signup flow (with signup hint)
- `/dashboard` - Protected route (requires authentication) - Main dashboard with navigation
- `/profile` - Protected route - Displays user account information and profile details
- `/tokens` - Protected route - Displays ID token, access token, and refresh token values
- `/logout` - Logs out the user
- `/callback` - Auth0 callback handler

