import { answerQuestion } from '../server/faqAnswers.js';

// Vercel runs this handler for each incoming FAQ request.
export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST.' });
  }
  const question = req.body?.question;
  if (typeof question !== 'string' || !question.trim() || question.length > 300) {
    return res.status(400).json({ error: 'Enter a question under 300 characters.' });
  }
  return res.status(200).json({ answer: answerQuestion(question) });
}
