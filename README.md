# Previous Year Question Analyzer

A web app that helps students prepare for exams. Paste questions from past papers, and it shows the **top five most frequently tested topics**, so you know what to study first.

## Features

- **Top five topics:** ranked by how many questions cover each topic, with the percentage of the paper they represent.
- **Two ways to find topics:**
  - *Detect automatically:* finds words and phrases that repeat across questions, ignoring filler words like "explain" and "write".
  - *Use my topic list:* you define topics and keywords (for example `Pointers: pointer, address of, null pointer`), and the app counts the matching questions. Presets for C programming, data structures and DBMS are included.
- **Highlighted keywords:** matching words are marked inside each question, so you can see why it was counted.
- **Smart parsing:** handles numbered questions (`1.`, `Q2`, `a)`), joins multi-line questions, and skips headers such as "Section A" or "2023".
- **Copy summary:** copies the ranked topics as plain text for your notes.
- **Input checks:** friendly messages for empty input, too few questions, or keywords that match nothing.
- **Responsive design:** works on phones and desktops, with automatic light and dark mode.
- **Private:** everything runs in your browser, and nothing you paste is uploaded.

## Tech Stack

HTML, CSS and vanilla JavaScript. There is no backend, no framework and no dependencies.

## How to Use

1. Paste past exam questions into the text box, one per line or numbered.
2. Choose how topics are found: automatically or with your own topic list.
3. Click **Analyze questions** to see the top five topics.
4. Open **Show these questions** under any topic to read the matching questions.

Click **Load sample** to try it with example C programming questions.

## Run Locally

```bash
git clone https://github.com/anshusinghh04/skill-development.git
cd skill-development/"question analyzer"
```

Open `index.html` in your browser. No install or build step is needed.

## Project Structure

```
question analyzer/
├── index.html   # Page structure
├── style.css    # Styling (light and dark mode)
└── script.js    # Question parsing, topic detection, page logic
```

## Environment Variables

None are required. A `.env.example` file is included in case an API is added later. Never commit a real `.env` file.

## Limitations

Automatic detection finds repeated wording, not meaning, so two phrasings of the same idea may be counted separately. For sharper results, use your own topic list.

## Future Improvements

- Total marks per topic
- CSV export of results
- PDF upload of question papers
- More subject presets
