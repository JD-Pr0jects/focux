import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function initializeBank(path = ':memory:') {
  const db = new DatabaseSync(path);
  try {
    for (const file of ['schema.sql', 'questions.sql']) {
      db.exec(readFileSync('database/' + file, 'utf8'));
    }
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

export function loadBank() {
  const db = initializeBank();
  try {
    const topics = db.prepare('SELECT * FROM topics ORDER BY position');
    const questions = db.prepare(
      'SELECT q.* FROM quizzes AS z JOIN questions AS q ON q.id = z.question_id WHERE z.topic_id = ? AND z.difficulty = ? ORDER BY z.position',
    );
    const readQuestions = (id, difficulty) => questions.all(id, difficulty).map(row => ({
      q: row.prompt,
      options: JSON.parse(row.options),
      answer: row.answer,
      why: row.explanation,
      steps: JSON.parse(row.steps),
      ...(row.terms ? { terms: JSON.parse(row.terms) } : {}),
    }));
    const material = db.prepare('SELECT title, url FROM official_material WHERE topic_id = ?');
    const bank = { saber: [], demo: [], levelBank: [] };
    for (const { id, group_name, title, lesson, cards } of topics.all()) {
      bank[group_name].push({ title, lesson, cards: JSON.parse(cards), quiz: readQuestions(id, 'base'), official: material.get(id) ?? null });
      if (group_name === 'saber') {
        bank.levelBank.push(Object.fromEntries(
          ['prueba', 'semi', 'real'].map(difficulty => [difficulty, readQuestions(id, difficulty)]),
        ));
      }
    }
    return bank;
  } finally {
    db.close();
  }
}
