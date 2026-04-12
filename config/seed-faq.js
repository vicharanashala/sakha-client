const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const connect = require('./connect');
const { silentExit } = require('./helpers');

const DEFAULT_FAQ_PATH = path.resolve(__dirname, '..', '..', 'visakha', 'faq.md');

const normalizeQuestion = (value) => value.toLowerCase().replace(/\s+/g, ' ').trim();

const stripMarkdownLinks = (value) =>
  value.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, text, url) => `${text} (${url})`);

function parseFaqTable(markdown) {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));

  const entries = [];
  for (const line of lines) {
    if (/^\|[-\s|]+\|$/.test(line)) {
      continue;
    }

    const columns = line
      .split('|')
      .slice(1, -1)
      .map((value) => value.trim());

    if (columns.length < 2) {
      continue;
    }

    const [question, answer, remarks = ''] = columns;
    if (!question || question.toLowerCase() === 'question') {
      continue;
    }

    const cleanQuestion = stripMarkdownLinks(question).trim();
    const cleanAnswer = stripMarkdownLinks(answer).trim();
    const cleanRemarks = stripMarkdownLinks(remarks).trim();

    if (!cleanQuestion || !cleanAnswer) {
      continue;
    }

    entries.push({
      question: cleanQuestion,
      answer: cleanAnswer,
      remarks: cleanRemarks || null,
      questionNormalized: normalizeQuestion(cleanQuestion),
      source: 'visakha/faq.md',
      updatedAt: new Date(),
    });
  }

  return entries;
}

(async () => {
  await connect();

  const inputPath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : DEFAULT_FAQ_PATH;

  if (!fs.existsSync(inputPath)) {
    console.red(`FAQ source file not found: ${inputPath}`);
    silentExit(1);
  }

  const markdown = fs.readFileSync(inputPath, 'utf8');
  const faqEntries = parseFaqTable(markdown);

  if (faqEntries.length === 0) {
    console.red('No FAQ entries were parsed from the source file.');
    silentExit(1);
  }

  const faqCollection = mongoose.connection.collection('faq_entries');

  await faqCollection.createIndex({ questionNormalized: 1 }, { unique: true });

  const operations = faqEntries.map((entry) => ({
    updateOne: {
      filter: { questionNormalized: entry.questionNormalized },
      update: {
        $set: entry,
        $setOnInsert: { createdAt: new Date() },
      },
      upsert: true,
    },
  }));

  const result = await faqCollection.bulkWrite(operations, { ordered: false });

  const inserted = result.upsertedCount || 0;
  const updated = result.modifiedCount || 0;

  console.green(`FAQ seed complete from: ${inputPath}`);
  console.green(`Total parsed: ${faqEntries.length}`);
  console.green(`Inserted: ${inserted}`);
  console.green(`Updated: ${updated}`);

  await mongoose.disconnect();
  silentExit(0);
})();

process.on('unhandledRejection', (error) => {
  console.error(error);
  process.exit(1);
});
