# Open Schedule — Lab 10 web submission

Open Schedule is a university academic workload and study planning web app. It uses HTML, CSS, JavaScript, Vite, and Supabase. Study Help forwards questions through a local TCP socket server.

## Run locally

Install Node.js 22.12 or newer. In the project folder run:

    npm ci
    npm run dev

Open http://localhost:3000.

For a production preview:

    npm run build
    npm start

The production server listens on PORT or 4173 by default.

## Database

Create a Supabase project and run database/supabase_schema.sql in the SQL editor. Copy .env.example to .env and set the project URL and publishable key. Keep private keys and database passwords out of the repository. Configure the authentication site URL to match the deployed address.

## Deployment

The Dockerfile builds the app and starts its Node server. render.yaml provides a Render web service configuration. Connect the repository to a Docker capable hosting service, set the two VITE_SUPABASE variables at build time and deploy. Confirm the public HTTPS address opens and Study Help responds. Static hosting alone cannot run the TCP FAQ service.

Public URL: pending deployment

## Testing log

| Input | Expected | Actual | Result |
| --- | --- | --- | --- |
| How do I add a subject? | Subject instructions | Open Subjects to add a course with its name and optional course code. You can edit or archive subjects from that page. | Pass |
| Empty question | HTTP 400 | HTTP 400 Bad Request | Pass |
| Production build | Build completes | Vite build completed successfully | Pass |

These results were observed locally. Add public deployment and browser screenshots after deployment.
