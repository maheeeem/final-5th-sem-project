# Study Help FAQ

Run the project with Node.js installed.

    npm install
    npm run dev

Open http://localhost:3000 and select Study Help in the bottom corner.
Ask about subjects, tasks, deadlines, priority, study hours or the focus timer.

## How it works

1. js/faqWidget.js displays the panel and sends the question to /api/faq.
2. server/faqGateway.js receives the browser request through Vite.
3. server/faqServer.js uses a TCP socket on localhost port 5000 to send the question and receive an answer.
4. server/faqAnswers.js matches keywords to a stored answer.
5. The panel displays the answer.

The Vite server starts the TCP server automatically. The FAQ uses the local server and does not save questions to the database. Use npm run preview after building to serve the FAQ with the preview server. A static-only host cannot run the socket server.

To add a question, add keywords and an answer in server/faqAnswers.js.
