import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function buildRetryStack(cwd: string) {
  const git = (...args: string[]) => execFileSync('git', args, { cwd });
  const write = (file: string, content: string) => writeFileSync(join(cwd, file), content + '\n');
  git('init', '-b', 'main');
  write('.git/info/exclude', '*.guide.xml\nstack.json');
  git('config', 'user.name', 'Reviewer');
  git('config', 'user.email', 'reviewer@example.com');
  write(
    'client.ts',
    `export async function getOrder(id: string) {
  const response = await fetch(\`/orders/\${id}\`);
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
}`
  );
  git('add', 'client.ts');
  git('commit', '-m', 'Load orders');
  write(
    'retry.ts',
    `export const maxAttempts = 3;

export function retryDelay(status: number, attempt: number) {
  if (attempt >= maxAttempts) return null;
  if (status !== 429 && status !== 503) return null;

  return 250 * 2 ** (attempt - 1);
}`
  );
  write(
    'retry.test.ts',
    `import { expect, test } from "vitest";
import { retryDelay } from "./retry";

test("backs off before retrying a busy server", () => {
  expect(retryDelay(503, 1)).toBe(250);
  expect(retryDelay(503, 2)).toBe(500);
  expect(retryDelay(503, 3)).toBeNull();
});

test("never retries a missing order", () => {
  expect(retryDelay(404, 1)).toBeNull();
});`
  );
  write(
    'client.ts',
    `import { retryDelay } from "./retry";

export async function getOrder(id: string) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(\`/orders/\${id}\`);
    if (response.ok) return response.json();

    const delay = retryDelay(response.status, attempt);
    if (delay === null) throw new Error(response.statusText);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
}`
  );
  write(
    'orders.md',
    `# Loading an order

A busy server can ask the client to try again.

| Response | Client behavior |
| --- | --- |
| 429 or 503 | Wait 250 ms, then 500 ms before the final attempt |
| 404 | Report the missing order immediately |
| 200 | Return the order |`
  );
  git('add', '.');
  write(
    'stack.json',
    JSON.stringify({
      diff_args: ['--staged'],
      prefix: 'orders-stack',
      steps: [
        {
          slug: '01-policy',
          subject: 'Define retry delays',
          description: 'Retry policy and tests',
          files: ['retry.ts', 'retry.test.ts'],
        },
        {
          slug: '02-client',
          subject: 'Retry order requests',
          description: 'Client integration and documentation',
          files: ['client.ts', 'orders.md'],
        },
      ],
    })
  );
  execFileSync(
    process.execPath,
    [
      join(__dirname, '../../.agents/skills/self-review-stack/scripts/stack.cjs'),
      'build',
      'stack.json',
    ],
    { cwd }
  );

  // Each guide pins the commits of its step.
  const [main, policy, client] = execFileSync(
    'git',
    ['rev-parse', 'main', 'orders-stack/01-policy', 'orders-stack/02-client'],
    { cwd, encoding: 'utf8' }
  )
    .trim()
    .split('\n');
  write(
    'policy.review.guide.xml',
    `<guide xmlns="urn:self-review-guide:v2" base-sha="${main}" head-sha="${policy}">
<overview>## When should we retry an order request?

Only **429** and **503** trigger a retry. The client waits longer after each failure and stops after three attempts.

\`\`\`mermaid
flowchart LR
  A[Request] --> B{Retry allowed?}
  B -->|Yes| C[Wait 250 or 500 ms] --> D[Retry]
  B -->|No| E[Return result]
\`\`\`</overview>
<group name="Retry policy"><rationale>Start with the two conditions that stop a retry.</rationale>
<slice path="retry.ts"><description>Calculates the delay or returns null to stop.</description>
<note line="5"><text>Only 429 and 503 continue past this line; every other status stops.</text>
<check>Confirm the documented retry statuses match this list</check></note></slice></group>
<group name="Boundary tests"><rationale>Check the last attempt and a missing order.</rationale>
<slice path="retry.test.ts"><description>Checks the delay sequence and the 404 case.</description></slice></group>
</guide>`
  );
  write(
    'client.review.guide.xml',
    `<guide xmlns="urn:self-review-guide:v2" base-sha="${policy}" head-sha="${client}">
<overview>## Where does the retry policy run?

The order client now calls **retryDelay** after a failed request. Follow the loop, then compare the documented responses with the code.</overview>
<group name="Order client"><rationale>Follow one request through the retry loop.</rationale>
<slice path="client.ts"><description>Waits between attempts and returns the first successful response.</description></slice></group>
<group name="API reference"><rationale>Compare the retry schedule with the public contract.</rationale>
<slice path="orders.md"><description>Lists the outcomes for each status code.</description></slice></group>
</guide>`
  );
}
