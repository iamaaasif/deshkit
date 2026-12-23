// Ask the MCP server what an assistant would ask, and write down both sides: node transcript.mjs

import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const QUESTIONS = [
  [
    'We pay salaries on the last working day before Eid-ul-Fitr 2027. Which day is that, and can it change?',
    [
      ['get_holidays', { year: 2027, from: '2027-03-01', to: '2027-03-15' }],
      ['check_working_day', { date: '2027-03-04' }],
    ],
  ],
  ['A customer wrote "Comilla, 3500". What is that?', [['search_places', { query: 'Comilla', limit: 1 }]]],
  ['Write 1,25,000.50 taka for a cheque, in Bangla.', [['format_money', { amount: '125000.50', style: 'words_bn' }]]],
  ['Is 01700-000000 a mobile number?', [['phone_info', { number: '01700-000000' }]]],
];

const command = fileURLToPath(new URL('../../packages/mcp/dist/bin.mjs', import.meta.url));
const client = new Client({ name: 'transcript', version: '1' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [command] }));
console.log(`# What an assistant asks Deshkit

Written by \`transcript.mjs\`, which talks to the real server. The questions are examples. An assistant decides by itself which
tools it calls, so yours may take another way to the answer.`);
for (const [question, calls] of QUESTIONS) {
  console.log(`\n## ${question}`);
  for (const [name, input] of calls) {
    const answer = await client.callTool({ name, arguments: input });
    if (answer.isError) throw new Error(`${name}: ${answer.content[0].text}`);
    console.log(`\n\`${name}\` ${JSON.stringify(input)}\n\n\`\`\`text\n${answer.content[0].text.trim()}\n\`\`\``);
  }
}
await client.close();
