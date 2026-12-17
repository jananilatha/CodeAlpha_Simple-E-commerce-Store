import db from '../config/db.js';

export function subscribeNewsletter(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const existing = db
      .prepare('SELECT id FROM newsletter_subscribers WHERE LOWER(email) = LOWER(?)')
      .get(email);

    if (existing) {
      return res.json({ message: `${email} is already subscribed to studio dispatches.` });
    }

    db.prepare('INSERT INTO newsletter_subscribers (email) VALUES (?)').run(email);
    return res.status(201).json({ message: `Subscribed ${email} to studio dispatches.` });
  } catch (err) {
    next(err);
  }
}

export function submitContactMessage(req, res, next) {
  try {
    const { name, email, message } = req.body;
    db.prepare('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)').run(
      name.trim(),
      email.trim().toLowerCase(),
      message.trim()
    );
    return res.status(201).json({
      message: 'Message received. Our fulfillment desk will reply within one business day.',
    });
  } catch (err) {
    next(err);
  }
}
