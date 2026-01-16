import express from 'express';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'db.json');

// Utility functions
async function readDB() {
  try {
    const data = await fs.readFile(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    if (err.code === 'ENOENT') {
      await writeDB({ students: [] });
      return { students: [] };
    }
    throw err;
  }
}

async function writeDB(content) {
  await fs.writeFile(DB_PATH, JSON.stringify(content, null, 2), 'utf-8');
}

function validateStudent(data, partial = false) {
  const errors = [];
  if (!partial || data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim().length < 2) {
      errors.push('Invalid name');
    }
  }
  if (!partial || data.course !== undefined) {
    if (typeof data.course !== 'string' || data.course.trim().length < 2) {
      errors.push('Invalid course');
    }
  }
  if (!partial || data.year !== undefined) {
    if (typeof data.year !== 'number' || data.year < 1) {
      errors.push('Invalid year');
    }
  }
  return errors;
}

function nextId(students) {
  return students.reduce((max, s) => Math.max(max, s.id || 0), 0) + 1;
}

// Routes

app.get('/', (req, res) => {
  res.send('🎓 Student Management System API is running');
});

app.get('/students', async (req, res) => {
  const db = await readDB();
  res.json({ success: true, data: db.students });
});

app.post('/students', async (req, res) => {
  const student = req.body;
  const errors = validateStudent(student);
  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  const db = await readDB();
  const newStudent = {
    id: nextId(db.students),
    name: student.name.trim(),
    course: student.course.trim(),
    year: student.year
  };

  db.students.push(newStudent);
  await writeDB(db);
  res.status(201).json({ success: true, data: newStudent });
});

app.put('/students', async (req, res) => {
  const { id, ...updates } = req.body;
  if (typeof id !== 'number') {
    return res.status(400).json({ success: false, message: 'Valid id required' });
  }

  const db = await readDB();
  const index = db.students.findIndex(s => s.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Student not found' });
  }

  const errors = validateStudent(updates, true);
  if (errors.length) {
    return res.status(400).json({ success: false, errors });
  }

  db.students[index] = { ...db.students[index], ...updates };
  await writeDB(db);
  res.json({ success: true, data: db.students[index] });
});

app.delete('/students/:id', async (req, res) => {
  const id = Number(req.params.id);
  const db = await readDB();
  const index = db.students.findIndex(s => s.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Student not found' });
  }

  const removed = db.students.splice(index, 1)[0];
  await writeDB(db);
  res.json({ success: true, data: removed });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});