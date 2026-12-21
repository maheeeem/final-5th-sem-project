import net from 'node:net';
import { answerQuestion } from './faqAnswers.js';

// TCP server inspired by the socket programming lab example.
export function startFaqServer() {
  const server = net.createServer(socket => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.setTimeout(5000, () => socket.destroy());
    socket.on('error', () => {});
    socket.on('data', chunk => {
      buffer += chunk;
      if (buffer.length > 2000) {
        socket.end('Question is too long.\n');
        return;
      }
      const newline = buffer.indexOf('\n');
      if (newline === -1) return;
      const question = buffer.slice(0, newline);
      socket.end(answerQuestion(question) + '\n');
    });
  });
  server.listen(0, '127.0.0.1');
  return server;
}

// TCP client sends one line and reads the server's answer.
export function askFaqServer(question, port) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(port, '127.0.0.1');
    let response = '';
    socket.setEncoding('utf8');
    socket.setTimeout(5000, () => socket.destroy(new Error('FAQ server timed out.')));
    socket.on('connect', () => socket.write(question + '\n'));
    socket.on('data', chunk => { response += chunk; });
    socket.on('end', () => resolve(response.trim()));
    socket.on('error', reject);
  });
}
