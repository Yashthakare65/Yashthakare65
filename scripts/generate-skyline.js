/**
 * Generate a cyberpunk isometric GitHub contribution skyline.
 * Requires Node.js 20+ and GH_TOKEN (classic PAT with read:user scope).
 */
const fs = require("node:fs");
const path = require("node:path");

const USERNAME = process.env.GITHUB_USERNAME || "Yashthakare65";
const TOKEN = process.env.GH_TOKEN;

if (!TOKEN) {
  console.error("Missing GH_TOKEN environment variable.");
  process.exit(1);
}

const query = `
  query($login: String!) {
    user(login: $login) {
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

async function getContributionCalendar() {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${TOKEN}`,
      "User-Agent": "cyberpunk-contribution-skyline"
    },
    body: JSON.stringify({
      query,
      variables: { login: USERNAME }
    })
  });

  const payload = await response.json();

  if (!response.ok || payload.errors || !payload.data?.user) {
    console.error(JSON.stringify(payload.errors || payload, null, 2));
    throw new Error(`GitHub GraphQL request failed (${response.status}).`);
  }

  return payload.data.user.contributionsCollection.contributionCalendar;
}

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;"
  })[char]);
}

function createSvg(calendar) {
  const days = calendar.weeks.flatMap((week) => week.contributionDays);
  const weeks = calendar.weeks.length;

  // Isometric grid dimensions.
  const cellW = 15;
  const cellH = 5;
  const depth = 4;
  const gap = 1;
  const originX = 115;
  const originY = 95;
  const maxCount = Math.max(1, ...days.map((day) => day.contributionCount));
  const maxHeight = 82;

  const project = (week, day, height = 0) => ({
    x: originX + (week - day) * (cellW + gap),
    y: originY + (week + day) * (cellH + gap) - height
  });

  const colorFor = (count) => {
    if (count === 0) return "#172033";
    const ratio = Math.min(1, count / maxCount);
    if (ratio < 0.25) return "#164E63";
    if (ratio < 0.5) return "#087E9B";
    if (ratio < 0.75) return "#6D4BC3";
    return "#B34DFF";
  };

  const parts = [];
  parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520" role="img" aria-labelledby="title desc">`);
  parts.push(`<title id="title">${escapeXml(USERNAME)} — Cyberpunk GitHub Contribution Skyline</title>`);
  parts.push(`<desc id="desc">An isometric neon skyline generated from ${calendar.totalContributions} GitHub contributions in the last year.</desc>`);
  parts.push(`
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#070B16"/>
        <stop offset="55%" stop-color="#10152B"/>
        <stop offset="100%" stop-color="#190F2D"/>
      </linearGradient>
      <linearGradient id="cyanGlow" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#67F5FF"/>
        <stop offset="100%" stop-color="#00A6D6"/>
      </linearGradient>
      <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
      <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
        <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#26324D" stroke-width="0.7" opacity=".45"/>
      </pattern>
    </defs>
  `);
  parts.push(`<rect width="1200" height="520" rx="22" fill="url(#bg)"/>`);
  parts.push(`<rect width="1200" height="520" rx="22" fill="url(#grid)" opacity=".55"/>`);
  parts.push(`<circle cx="990" cy="95" r="52" fill="#8B35D8" opacity=".12" filter="url(#glow)"/>`);
  parts.push(`<circle cx="990" cy="95" r="34" fill="none" stroke="#B34DFF" stroke-width="1.5" opacity=".7"/>`);
  parts.push(`<path d="M0 385 Q300 330 600 385 T1200 360" fill="none" stroke="#00D9FF" opacity=".18" stroke-width="2"/>`);
  parts.push(`<text x="58" y="58" fill="#75F1FF" font-family="Arial, sans-serif" font-size="15" letter-spacing="4">GITHUB // CONTRIBUTION NETWORK</text>`);
  parts.push(`<text x="58" y="91" fill="#F4F1FF" font-family="Arial, sans-serif" font-size="27" font-weight="700">${escapeXml(USERNAME)}</text>`);
  parts.push(`<text x="1140" y="60" text-anchor="end" fill="#BCA8E8" font-family="Arial, sans-serif" font-size="13">${calendar.totalContributions.toLocaleString("en-US")} CONTRIBUTIONS / LAST YEAR</text>`);

  // Draw low-intensity ground tiles first, then elevated buildings.
  const cubes = [];
  days.forEach((day, index) => {
    const week = Math.floor(index / 7);
    const weekday = index % 7;
    const count = day.contributionCount;
    const height = count === 0 ? 2 : Math.max(7, (count / maxCount) * maxHeight);
    const p = project(week, weekday, height);
    const x = p.x;
    const y = p.y;
    const w = cellW;
    const h = cellH;
    const d = depth;
    const color = colorFor(count);
    const top = `${x},${y} ${x+w},${y-h/2} ${x+w+d},${y-h/2+d} ${x+d},${y+d}`;
    const left = `${x},${y} ${x+d},${y+d} ${x+d},${y+d+height} ${x},${y+height}`;
    const right = `${x+d},${y+d} ${x+w+d},${y-h/2+d} ${x+w+d},${y-h/2+d+height} ${x+d},${y+d+height}`;
    cubes.push({ sort: week + weekday, svg:
      `<g opacity="${count === 0 ? 0.42 : 0.96}">
        <polygon points="${left}" fill="#102A46" stroke="#164E63" stroke-width=".6"/>
        <polygon points="${right}" fill="${count === 0 ? "#111A30" : "#38205D"}" stroke="${color}" stroke-width=".55"/>
        <polygon points="${top}" fill="${color}" stroke="${count > 0 ? "#9AF8FF" : "#26324D"}" stroke-width=".65" ${count >= maxCount * .7 ? 'filter="url(#glow)"' : ""}/>
      </g>`
    });
  });
  cubes.sort((a,b) => a.sort - b.sort).forEach((cube) => parts.push(cube.svg));

  parts.push(`<path d="M58 455 H1142" stroke="#31516C" stroke-width="1"/>`);
  parts.push(`<text x="58" y="482" fill="#8EA3C7" font-family="Arial, sans-serif" font-size="12">LOW ACTIVITY</text>`);
  parts.push(`<rect x="155" y="470" width="15" height="8" rx="2" fill="#164E63"/><rect x="177" y="470" width="15" height="8" rx="2" fill="#087E9B"/><rect x="199" y="470" width="15" height="8" rx="2" fill="#6D4BC3"/><rect x="221" y="470" width="15" height="8" rx="2" fill="#B34DFF"/>`);
  parts.push(`<text x="1142" y="482" text-anchor="end" fill="#8EA3C7" font-family="Arial, sans-serif" font-size="12">HIGH ACTIVITY</text>`);
  parts.push(`<text x="600" y="505" text-anchor="middle" fill="#4F6B91" font-family="Arial, sans-serif" font-size="10" letter-spacing="3">BUILD • CONTRIBUTE • REPEAT</text>`);
  parts.push(`</svg>`);

  return parts.join("\n");
}

async function main() {
  const calendar = await getContributionCalendar();
  const svg = createSvg(calendar);
  const output = path.join(process.cwd(), "assets", "contribution-skyline.svg");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, svg, "utf8");
  console.log(`Generated ${output} using ${calendar.totalContributions} contributions across ${calendar.weeks.length} weeks.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
