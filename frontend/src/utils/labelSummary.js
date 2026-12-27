// The server always sends the summary in this order. The early warning is missing when nothing is close to a limit.
const TOPICS = ['Samples', 'Water quality', 'Stations', 'Main problem', 'Early warning'];

// Gives each part of the written summary its topic, e.g. { topic: 'Stations', text: '1 station needs action: A.' }
export const labelSummary = (sentences) =>
  sentences.map((sentence, index) => ({ topic: TOPICS[index], text: sentence.replace(/^Early warning: /, '') }));

// One topic per line, for the copied text and the Excel report
export const summaryToText = (sentences) => labelSummary(sentences).map(({ topic, text }) => `${topic}: ${text}`).join('\n');
