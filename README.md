# Find Your Spotify Twin

A small web app: people upload their two Spotify Wrapped "audio twin" slides, AI reads them, they tell us about
themselves, and when two people's slides describe each other exactly, both get an email with each other's contact.

**Built with:** Next.js (the website) · Supabase (the database) · Claude (reads screenshots) · Resend (emails) · Vercel (hosting).

## How it works

1. **Landing** → **Upload** the two slides (or type the details in by hand).
2. Claude reads each screenshot and says which slide it is. Wrong or missing slides get an error state.
3. **Confirm** what was read and fix anything that's off.
4. **About You**: your own star sign, city, age, (optional) month you joined Spotify, email twice, optional name and
   Instagram, and the consent checkbox.
5. We save it, email a private **status link**, and look for a twin right away.
6. **Matching is exact and two-way:** your twin slide must match their About You (city, country, age, star sign, and
   joined month if they gave it) *and* their twin slide must match your About You. When it does, both people get a
   "We found your twin" email and the status page shows the twin's contact.
7. A match can be reported (it's hidden and never made again), and anyone can unsubscribe or delete their data from the
   link at the bottom of every email.

Screenshots are never stored: only the details read from them.

## Pages

| Address | What it is |
| --- | --- |
| `/` | Landing |
| `/start` | Upload → reading → confirm → About You → "Thanks, You're In" (or manual entry) |
| `/s/<link>` | Personal status page: still looking, or the match |
| `/s/<link>/reported` | After reporting a wrong match |
| `/u/<link>` | Unsubscribe or delete my data |

## Try it on your own computer with no accounts

```bash
npm install
DEMO_MODE=1 npm run dev
```

Open http://localhost:3000. In demo mode the AI is faked by file name (a file with `connect` in its name counts as the
"How you're connected" slide, `songs` or `wrong` counts as a wrong slide, anything else is the audio twin slide), data
lives in memory, and emails are printed in the terminal instead of sent.

## Going live

See the step-by-step guide in the pull request that added this app, or the summary:

1. **Supabase:** make a project, open SQL Editor, paste `supabase/schema.sql`, Run. Copy the project URL and secret key.
2. **Anthropic:** make an API key at console.anthropic.com and set a monthly spend limit.
3. **Resend:** make an API key, and verify a domain you own so emails can go to anyone.
4. **Vercel:** import this GitHub repo, add the values from `.env.example` as Environment Variables, Deploy.
