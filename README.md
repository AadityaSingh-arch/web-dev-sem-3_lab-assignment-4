# Lab 4 - Secure Connect and Communication Platform

Node.js + Express + JWT + bcrypt + dotenv + Socket.IO + MongoDB (official `mongodb` driver) + EventEmitter.

## Run
1. Install Node 18+ and start MongoDB (local `mongod` or an Atlas URI).
2. `npm install`
3. `cp .env.example .env` and set `JWT_SECRET` (a `.env` is already included for local use).
4. `npm start` -> http://localhost:5000 (a test UI is served at `/`).

## API
| Method | Route | Access |
|---|---|---|
| POST | /api/auth/signup | public |
| POST | /api/auth/login | public (returns JWT + sets `token` cookie) |
| POST | /api/auth/logout | public |
| POST/GET | /api/notes | JWT (own notes) |

Send the token as `Authorization: Bearer <token>` or via the `token` cookie.
No token -> 403 `No token provided`; bad/expired token -> 401.

## Socket.IO
Connect with `io({ auth: { token } })`. Events: `joinRoom`, `leaveRoom`, `chatMessage {room,text}`, `typing`;
server emits `history`, `chatMessage`, `system`, `typing`. Everyone auto-joins `general`.

## EventEmitter
`src/events/appEvents.js` emits/listens to: user:registered, user:login, user:login_failed, note:created, note:deleted, chat:join, chat:message.

## Admin role
Sign up with an email listed in `ADMIN_EMAILS` (.env) to get the `admin` role. Roles cannot be self-assigned.

## Screenshots

### Application UI

The application provides signup/login controls, protected notes, and real-time Socket.IO chat in a single test interface.

![Secure Connect application interface](Screenshots/Screenshot%202026-11-27%20120842.png)

![Secure Connect logged-in interface](Screenshots/Screenshot%202026-11-27%20120855.png)

### API Testing

Credential and token values in the API screenshots have been redacted.

#### User Signup

`POST /api/auth/signup` registers a user and returns the created user data.

![User signup in Postman](Screenshots/Screenshot%202026-11-27%20121456.png)

#### User Login

`POST /api/auth/login` validates the credentials and returns a JWT token.

![User login in Postman](Screenshots/Screenshot%202026-11-27%20121514.png)

#### Protected Notes

`GET /api/notes` uses the authenticated token to return the user's notes.

![Protected notes request in Postman](Screenshots/Screenshot%202026-11-27%20121555.png)

#### Logout

`POST /api/auth/logout` clears the authentication session.

![Logout request in Postman](Screenshots/Screenshot%202026-11-27%20121733.png)

#### Authentication Required

`GET /api/auth/me` is protected and returns `403 Forbidden` when no token is provided.

![Protected route without a token](Screenshots/Screenshot%202026-11-27%20121800.png)
