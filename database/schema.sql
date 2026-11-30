PRAGMA foreign_keys = ON;

CREATE TABLE topics (
  id INTEGER PRIMARY KEY,
  group_name TEXT NOT NULL CHECK (group_name IN ('saber', 'demo')),
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  lesson TEXT NOT NULL,
  cards TEXT NOT NULL CHECK (json_valid(cards)),
  UNIQUE (group_name, position)
);

CREATE TABLE questions (
  id INTEGER PRIMARY KEY,
  topic_id INTEGER NOT NULL REFERENCES topics(id),
  prompt TEXT NOT NULL,
  options TEXT NOT NULL CHECK (json_valid(options) AND json_array_length(options) = 4),
  answer INTEGER NOT NULL CHECK (answer BETWEEN 0 AND 3),
  explanation TEXT NOT NULL,
  steps TEXT NOT NULL CHECK (json_valid(steps)),
  terms TEXT CHECK (json_valid(terms)),
  UNIQUE (topic_id, prompt),
  UNIQUE (id, topic_id)
);

CREATE TABLE quizzes (
  topic_id INTEGER NOT NULL REFERENCES topics(id),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('base', 'prueba', 'semi', 'real')),
  position INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  FOREIGN KEY (question_id, topic_id) REFERENCES questions(id, topic_id),
  PRIMARY KEY (topic_id, difficulty, position)
);

CREATE TABLE official_material (
  topic_id INTEGER PRIMARY KEY REFERENCES topics(id),
  title TEXT NOT NULL,
  url TEXT NOT NULL CHECK (url LIKE 'https://www.icfes.gov.co/%')
);
