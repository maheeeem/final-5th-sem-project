# Open Schedule on Ubuntu

## Install dependencies

Install Node.js 22.12 or later with npm using your preferred Node.js installation method. Check the versions with:

    node --version
    npm --version

Extract the source ZIP and open a terminal in the extracted project folder. Then run:

    npm ci
    cp .env.example .env

Edit .env to contain your Supabase project URL and publishable key. The example file shows the variable names. Run database/supabase_schema.sql in your Supabase SQL editor if the database has not been set up yet.

## Start locally

    npm run dev

Open http://localhost:3000 in your browser. Select Study Help and ask about subjects. The local web server starts the FAQ TCP service automatically on port 5000.

## Production preview

    npm run build
    npm start

Open http://localhost:4173. Stop the server with Ctrl+C.

## Public deployment

The included Dockerfile and render.yaml support deployment as a web service. Connect the repository to a Docker capable host, set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in its environment, and deploy. Set the Supabase authentication site URL to the public HTTPS address. The service reads the host's PORT environment variable.

Record the actual public URL and capture the deployed page and successful deployment logs after the host reports success. The local setup does not itself create a public URL.

## Testing log

See SUBMISSION.md for the observed local valid and invalid FAQ requests and build result.
