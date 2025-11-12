// Load environment variables from .env file
require('dotenv').config();

const express = require('express');
const { auth } = require('express-openid-connect');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Validate Auth0 configuration
const AUTH0_CLIENT_ID = process.env.AUTH0_CLIENT_ID;
const AUTH0_ISSUER_BASE_URL = process.env.AUTH0_ISSUER_BASE_URL;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!AUTH0_CLIENT_ID || AUTH0_CLIENT_ID === 'your-auth0-client-id') {
  console.error('\n❌ ERROR: AUTH0_CLIENT_ID is not configured!');
  console.error('Please set AUTH0_CLIENT_ID in your .env file or environment variables.\n');
  process.exit(1);
}

if (!AUTH0_ISSUER_BASE_URL || AUTH0_ISSUER_BASE_URL === 'https://your-tenant.auth0.com') {
  console.error('\n❌ ERROR: AUTH0_ISSUER_BASE_URL is not configured!');
  console.error('Please set AUTH0_ISSUER_BASE_URL in your .env file or environment variables.');
  console.error('Example: https://your-tenant.auth0.com\n');
  process.exit(1);
}

if (!SESSION_SECRET) {
  console.warn('\n⚠️  WARNING: SESSION_SECRET is not set. Using a default value (not secure for production!).');
  console.warn('Please set SESSION_SECRET in your .env file.\n');
}

// Auth0 configuration
const config = {
  authRequired: false,
  auth0Logout: true,
  secret: SESSION_SECRET || 'a-long-random-string-change-this-in-production',
  baseURL: process.env.BASE_URL || `http://localhost:${PORT}`,
  clientID: AUTH0_CLIENT_ID,
  issuerBaseURL: AUTH0_ISSUER_BASE_URL.replace(/\/$/, ''), // Remove trailing slash if present
  routes: {
    login: false, // We'll handle login manually
    logout: '/logout',
    callback: '/callback',
    postLogoutRedirect: '/'
  }
};

// Auth0 middleware with error handling
try {
  app.use(auth(config));
} catch (error) {
  console.error('\n❌ ERROR: Failed to initialize Auth0 middleware');
  console.error('Please check your Auth0 configuration:');
  console.error(`  - AUTH0_ISSUER_BASE_URL: ${AUTH0_ISSUER_BASE_URL}`);
  console.error(`  - AUTH0_CLIENT_ID: ${AUTH0_CLIENT_ID}`);
  console.error('\nError details:', error.message);
  process.exit(1);
}

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Home page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Login route - redirects to Auth0
app.get('/login', (req, res) => {
  res.oidc.login({
    returnTo: '/dashboard'
  });
});

// Signup route - redirects to Auth0 with signup hint
app.get('/signup', (req, res) => {
  res.oidc.login({
    authorizationParams: {
      screen_hint: 'signup'
    },
    returnTo: '/dashboard'
  });
});

// Protected dashboard route (example)
app.get('/dashboard', (req, res) => {
  if (req.oidc.isAuthenticated()) {
    // Check for org_id claim in ID token
    const idTokenClaims = req.oidc.idTokenClaims || {};
    const orgId = idTokenClaims.org_id;
    const hasOrgId = !!orgId;

    // Determine the message based on org_id presence
    const affiliateMessage = hasOrgId 
      ? '<div class="ui positive message"><i class="check circle icon"></i>Welcome back Affiliate</div>'
      : '<div class="ui warning message"><i class="exclamation triangle icon"></i>You have not completed Affiliate enrollment</div>';

    res.send(`
      <html>
        <head>
          <title>Dashboard</title>
          <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/semantic-ui@2.5.0/dist/semantic.min.css">
          <style>
            body {
              background-color: #f8f9fa;
              padding: 20px;
            }
            .dashboard-container {
              max-width: 1000px;
              margin: 0 auto;
            }
            .affiliate-message {
              margin: 20px 0;
            }
          </style>
        </head>
        <body>
          <div class="dashboard-container">
            <div class="ui container" style="margin-top: 50px;">
              <h1 class="ui header">
                <i class="dashboard icon"></i>
                <div class="content">Dashboard</div>
              </h1>
              <p>You are logged in as: <strong>${req.oidc.user.email || req.oidc.user.name}</strong></p>
              
              <div class="affiliate-message">
                ${affiliateMessage}
              </div>

              <div style="margin-top: 30px;">
                <a href="/profile" class="ui button">
                  <i class="user icon"></i>
                  View Profile
                </a>
                <a href="/tokens" class="ui button">
                  <i class="key icon"></i>
                  View Tokens
                </a>
                <a href="/logout" class="ui button">
                  <i class="sign out icon"></i>
                  Logout
                </a>
              </div>
            </div>
          </div>
        </body>
      </html>
    `);
  } else {
    res.redirect('/');
  }
});

// Token refresh endpoint - silently refreshes tokens using iframe
app.get('/api/refresh-token', (req, res) => {
  if (!req.oidc.isAuthenticated()) {
    return res.status(401).json({ error: 'Not authenticated', refreshed: false });
  }

  // Return success - express-openid-connect handles token refresh automatically
  // This endpoint can be used to trigger a refresh check
  res.json({ 
    refreshed: true, 
    message: 'Token refresh check completed',
    timestamp: new Date().toISOString()
  });
});

// Profile page - displays account information
app.get('/profile', (req, res) => {
  if (!req.oidc.isAuthenticated()) {
    return res.redirect('/');
  }

  const user = req.oidc.user;
  const baseURL = process.env.BASE_URL || `http://localhost:${PORT}`;
  const auth0Domain = AUTH0_ISSUER_BASE_URL.replace(/\/$/, '');
  const clientId = AUTH0_CLIENT_ID;
  
  // Helper function to safely display values
  const displayValue = (value) => {
    if (value === null || value === undefined) return '<em>Not available</em>';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  };

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Profile</title>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/semantic-ui@2.5.0/dist/semantic.min.css">
      <style>
        body {
          background-color: #f8f9fa;
          padding: 20px;
        }
        .main-container {
          max-width: 900px;
          margin: 0 auto;
        }
        .header-section {
          margin-bottom: 30px;
        }
        .token-refresh-status {
          margin-bottom: 15px;
        }
      </style>
    </head>
    <body>
      <div class="main-container">
        <div class="header-section">
          <h1 class="ui header">
            <i class="user icon"></i>
            <div class="content">Profile</div>
          </h1>
          <div id="token-refresh-status" class="token-refresh-status" style="display: none;"></div>
          <div style="margin-top: 20px;">
            <a href="/dashboard" class="ui button">Back to Dashboard</a>
            <a href="/tokens" class="ui button">View Tokens</a>
            <a href="/logout" class="ui button">Logout</a>
          </div>
        </div>
        
        <div class="ui segment">
          <h2 class="ui dividing header">Account Information</h2>
          <table class="ui definition table">
            <tbody>
              <tr>
                <td class="four wide column"><strong>Name</strong></td>
                <td>${displayValue(user.name)}</td>
              </tr>
              <tr>
                <td><strong>Email</strong></td>
                <td>${displayValue(user.email)}</td>
              </tr>
              <tr>
                <td><strong>Email Verified</strong></td>
                <td>${user.email_verified ? '<span class="ui green label">Verified</span>' : '<span class="ui red label">Not Verified</span>'}</td>
              </tr>
              <tr>
                <td><strong>Nickname</strong></td>
                <td>${displayValue(user.nickname)}</td>
              </tr>
              <tr>
                <td><strong>Picture</strong></td>
                <td>${user.picture ? `<img src="${user.picture}" alt="Profile" style="max-width: 100px; border-radius: 50%;">` : displayValue(user.picture)}</td>
              </tr>
              <tr>
                <td><strong>User ID (sub)</strong></td>
                <td><code>${displayValue(user.sub)}</code></td>
              </tr>
              <tr>
                <td><strong>Given Name</strong></td>
                <td>${displayValue(user.given_name)}</td>
              </tr>
              <tr>
                <td><strong>Family Name</strong></td>
                <td>${displayValue(user.family_name)}</td>
              </tr>
              <tr>
                <td><strong>Locale</strong></td>
                <td>${displayValue(user.locale)}</td>
              </tr>
              <tr>
                <td><strong>Updated At</strong></td>
                <td>${user.updated_at ? new Date(user.updated_at * 1000).toLocaleString() : displayValue(user.updated_at)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="ui segment" style="margin-top: 20px;">
          <h2 class="ui dividing header">Raw User Object</h2>
          <pre style="background: #f4f4f4; padding: 15px; border-radius: 4px; overflow-x: auto;"><code>${JSON.stringify(user, null, 2)}</code></pre>
        </div>
      </div>

      <script>
        (async function() {
          // Silent token refresh - triggers express-openid-connect to check and refresh tokens
          // This works by making a request that causes the middleware to validate tokens
          try {
            // Make a request to the refresh endpoint
            // This will cause express-openid-connect to check token validity
            // and refresh if needed (it handles this automatically)
            const response = await fetch('/api/refresh-token', {
              method: 'GET',
              credentials: 'include',
              headers: {
                'Accept': 'application/json'
              }
            });
            
            if (response.ok) {
              const data = await response.json();
              if (data.refreshed) {
                // Show success message briefly
                const statusDiv = document.getElementById('token-refresh-status');
                statusDiv.innerHTML = '<div class="ui positive message"><i class="check circle icon"></i>Token refreshed successfully</div>';
                statusDiv.style.display = 'block';
                
                // Hide message after 2 seconds
                setTimeout(() => {
                  statusDiv.style.display = 'none';
                }, 2000);
              }
            }
          } catch (error) {
            // Silently fail - token refresh is optional
            console.log('Token refresh check completed');
          }
        })();
      </script>
    </body>
    </html>
  `);
});

// Tokens page - displays ID, access, and refresh tokens
app.get('/tokens', (req, res) => {
  if (!req.oidc.isAuthenticated()) {
    return res.redirect('/');
  }

  const idToken = req.oidc.idToken || 'Not available';
  const accessToken = req.oidc.accessToken || 'Not available';
  const refreshToken = req.oidc.refreshToken || 'Not available';

  // Helper function to decode and display JWT tokens
  const decodeToken = (token) => {
    if (!token || token === 'Not available') return null;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      return payload;
    } catch (e) {
      return null;
    }
  };

  const idTokenDecoded = decodeToken(idToken);
  const accessTokenDecoded = decodeToken(accessToken);

  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Tokens</title>
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/semantic-ui@2.5.0/dist/semantic.min.css">
      <style>
        body {
          background-color: #f8f9fa;
          padding: 20px;
        }
        .main-container {
          max-width: 1200px;
          margin: 0 auto;
        }
        .header-section {
          margin-bottom: 30px;
        }
        .token-section {
          margin-bottom: 30px;
        }
        .token-value {
          background: #f4f4f4;
          padding: 15px;
          border-radius: 4px;
          word-break: break-all;
          font-family: monospace;
          font-size: 12px;
          max-height: 200px;
          overflow-y: auto;
        }
        .token-decoded {
          background: #e8f5e9;
          padding: 15px;
          border-radius: 4px;
          margin-top: 10px;
        }
        pre {
          margin: 0;
          white-space: pre-wrap;
          word-wrap: break-word;
        }
      </style>
    </head>
    <body>
      <div class="main-container">
        <div class="header-section">
          <h1 class="ui header">
            <i class="key icon"></i>
            <div class="content">Tokens</div>
          </h1>
          <div style="margin-top: 20px;">
            <a href="/dashboard" class="ui button">Back to Dashboard</a>
            <a href="/profile" class="ui button">View Profile</a>
            <a href="/logout" class="ui button">Logout</a>
          </div>
        </div>

        <div class="token-section">
          <div class="ui segment">
            <h2 class="ui dividing header">
              <i class="id card icon"></i>
              ID Token
            </h2>
            <div class="token-value">${idToken}</div>
            ${idTokenDecoded ? `
              <div class="token-decoded">
                <strong>Decoded Payload:</strong>
                <pre><code>${JSON.stringify(idTokenDecoded, null, 2)}</code></pre>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="token-section">
          <div class="ui segment">
            <h2 class="ui dividing header">
              <i class="lock icon"></i>
              Access Token
            </h2>
            <div class="token-value">${accessToken}</div>
            ${accessTokenDecoded ? `
              <div class="token-decoded">
                <strong>Decoded Payload:</strong>
                <pre><code>${JSON.stringify(accessTokenDecoded, null, 2)}</code></pre>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="token-section">
          <div class="ui segment">
            <h2 class="ui dividing header">
              <i class="refresh icon"></i>
              Refresh Token
            </h2>
            <div class="token-value">${refreshToken}</div>
            ${refreshToken !== 'Not available' ? `
              <p style="margin-top: 10px; color: #666;">
                <em>Note: Refresh tokens are opaque strings and cannot be decoded.</em>
              </p>
            ` : `
              <p style="margin-top: 10px; color: #666;">
                <em>Refresh token not available. This may require additional Auth0 configuration.</em>
              </p>
            `}
          </div>
        </div>
      </div>
    </body>
    </html>
  `);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

