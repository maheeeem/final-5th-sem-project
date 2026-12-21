import { startFaqServer, askFaqServer } from './faqServer.js';

// Browsers send HTTP to Vite. The gateway forwards the question over TCP.
export function faqGateway() {
  function connect(vite) {
      const server = startFaqServer();
      server.on('error', error => console.error('FAQ socket server:', error.message));
      vite.httpServer?.once('close', () => server.close());
      vite.middlewares.use('/api/faq', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Use POST.' }));
          return;
        }
        try {
          let body = '';
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 1500) throw new Error('Invalid question.');
          }
          const { question } = JSON.parse(body);
          if (typeof question !== 'string' || !question.trim() || question.length > 300 || /[\r\n]/.test(question)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Enter a question under 300 characters.' }));
            return;
          }
          const address = server.address();
          if (!address) throw new Error('FAQ server is starting.');
          const answer = await askFaqServer(question.trim(), address.port);
          res.end(JSON.stringify({ answer }));
        } catch {
          res.statusCode = 503;
          res.end(JSON.stringify({ error: 'FAQ server unavailable. Please try again.' }));
        }
      });
  }
  return {
    name: 'open-schedule-faq',
    configureServer: connect,
    configurePreviewServer: connect
  };
}
