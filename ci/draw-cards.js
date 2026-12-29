// Draws the pictures with my numbers and languages for the README, in a light and a dark version.
// Run: GITHUB_TOKEN=... node ci/draw-cards.js retr0sity dist
const fs = require('fs'), path = require('path');
const [user, folder] = process.argv.slice(2);

const query = `query($user: String!) { user(login: $user) {
  followers { totalCount }
  contributionsCollection { contributionCalendar { totalContributions } }
  repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) { totalCount nodes {
    stargazerCount languages(first: 20, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } } }
} }`;

const themes = {
  light: { back: '#ffffff', line: '#d1d9e0', text: '#1f2328', quiet: '#59636e', accent: '#6b3fc4' },
  dark: { back: '#0d1117', line: '#3d444d', text: '#f0f6fc', quiet: '#9198a1', accent: '#b79cf5' },
};
const escape = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function card(theme, title, height, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="${height}" viewBox="0 0 400 ${height}" role="img" aria-label="${escape(title)}" font-family="-apple-system, 'Segoe UI', 'Noto Sans', Helvetica, Arial, sans-serif">
<rect x="0.5" y="0.5" width="399" height="${height - 1}" rx="6" fill="${theme.back}" stroke="${theme.line}"/>
<text x="24" y="36" font-size="16" font-weight="600" fill="${theme.accent}">${escape(title)}</text>
${body}
</svg>
`;
}

function numbers(theme, data) {
  const rows = [
    ['Contributions in the last year', data.contributionsCollection.contributionCalendar.totalContributions],
    ['Public projects', data.repositories.totalCount],
    ['Stars', data.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0)],
    ['Followers', data.followers.totalCount],
  ];
  return card(theme, 'My GitHub in numbers', 170, rows.map(([name, value], i) =>
    `<text x="24" y="${66 + i * 26}" font-size="14" fill="${theme.quiet}">${name}</text><text x="376" y="${66 + i * 26}" font-size="14" font-weight="600" text-anchor="end" fill="${theme.text}">${value.toLocaleString('en')}</text>`).join('\n'));
}

function languages(theme, data) {
  const sizes = new Map();
  for (const { languages } of data.repositories.nodes)
    for (const { size, node } of languages.edges)
      sizes.set(node.name, { color: node.color || '#8b949e', size: (sizes.get(node.name)?.size || 0) + size });
  const total = [...sizes.values()].reduce((sum, l) => sum + l.size, 0);
  const top = [...sizes].sort((a, b) => b[1].size - a[1].size).slice(0, 8);
  const shown = top.reduce((sum, [, l]) => sum + l.size, 0);
  let x = 24;
  const bar = top.map(([, l]) => { const w = 352 * l.size / shown, part = `<rect x="${x.toFixed(2)}" y="52" width="${w.toFixed(2)}" height="8" fill="${l.color}"/>`; x += w; return part; }).join('');
  const names = top.map(([name, l], i) => {
    const left = 24 + (i % 2) * 184, y = 84 + Math.floor(i / 2) * 22;
    return `<circle cx="${left + 5}" cy="${y - 4}" r="5" fill="${l.color}"/><text x="${left + 18}" y="${y}" font-size="13" fill="${theme.text}">${escape(name)} <tspan fill="${theme.quiet}">${(100 * l.size / total).toFixed(1)}%</tspan></text>`;
  }).join('\n');
  return card(theme, 'Languages in my public projects', 170, `<clipPath id="round"><rect x="24" y="52" width="352" height="8" rx="4"/></clipPath><g clip-path="url(#round)">${bar}</g>\n${names}`);
}

async function main() {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` }, body: JSON.stringify({ query, variables: { user } }),
  });
  const answer = await response.json();
  // Stop here, so that the pictures of yesterday stay
  if (!answer.data?.user) throw new Error(`GitHub gave no data: ${response.status} ${JSON.stringify(answer.errors || answer.message)}`);
  fs.mkdirSync(folder, { recursive: true });
  for (const [name, theme] of Object.entries(themes)) {
    fs.writeFileSync(path.join(folder, `numbers-${name}.svg`), numbers(theme, answer.data.user));
    fs.writeFileSync(path.join(folder, `languages-${name}.svg`), languages(theme, answer.data.user));
  }
}
main();
