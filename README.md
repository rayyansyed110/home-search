# PriceRealEstateRight.com: home search (OneKey MLS)

Zillow-style home search for Queens, New York City and Nassau County. The guessing game is a separate site at PriceRealEstateRight.games, with its own code and database.

**Built with:** Next.js, PostgreSQL, Drizzle, Tailwind, Leaflet maps.

## What works now (part 1)
- Search by neighborhood, address, ZIP or MLS number, with suggestions
- For sale, for rent and sold; filters for price, beds, baths, home type, size, monthly charges, days listed and keyword
- Map with price pins; moving the map updates the list
- Listing pages with photo gallery, facts, map, similar homes, and a tour request or question form
- Accounts with password reset, saved homes, saved searches and past requests
- OneKey MLS sync through MLS Grid, waiting only for an access token

**Agent CRM (part 2)**, at `/crm`
- Everyone who signs up, asks about a home or is added by hand becomes a lead
- Score from 0 to 100 worked out from what they do on the site, with the reasons shown. 35 and up is hot, 15 and up is warm. The point values are in `src/lib/leads.ts`
- Stages, follow-up dates, notes and calls, full history, and what they seem to be looking for
- Admins see everyone, assign leads and manage the team. Agents see only their own leads
- Deleting a person's data on request

Not built yet: "Get Expert Opinion", cost analysis, Open House Live NYC, Bengali, links to the game site, emailed alerts for saved searches. New requests are also emailed to `LEADS_EMAIL` and the assigned agent.

## Run it
Needs Node 20+ and an empty PostgreSQL database (Neon works).
```bash
npm install
cp .env.example .env     # fill in DATABASE_URL
npm run db:migrate       # creates the tables
npm run db:sample        # adds 168 invented homes and 10 invented leads
npm run dev              # http://localhost:3000
```

## Put it online in Dan's accounts
1. **GitHub (Dan):** make a new empty repository and invite the developer as a collaborator. The developer pushes this folder to it.
2. **Vercel (Dan):** Add New > Project, import that repository. The first build fails without a database, which is fine.
3. **Database (Dan):** in the Vercel project, Storage > Neon > create, and connect it. This fills in `DATABASE_URL`.
4. **Settings:** add these in Vercel's environment variables: `CRON_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (10+ characters), `LEADS_EMAIL`, `RESEND_API_KEY`, `EMAIL_FROM` and the `NEXT_PUBLIC_` names.
5. **Redeploy.** The build creates the tables, the first admin and the sample homes by itself.
6. Sign in at `/login`, then remove `ADMIN_PASSWORD` from Vercel.

Another way to make the first admin: create a normal account on the site, set only `ADMIN_EMAIL` to that email, redeploy, then remove it. After that, admins add people under Leads > Team.

## Connect OneKey MLS
1. In MLS Grid, register the developer or brokerage as a data consumer, choose OneKey MLS, and give the site's address (a staging address is accepted).
2. The broker signs the license agreement MLS Grid emails.
3. After OneKey approves the site, create an access token in MLS Grid. **Tokens last six months at most; put a reminder in the calendar.**
4. Set `MLSGRID_TOKEN`. Choose how photos are served with `MEDIA_MODE` (see `.env.example`).
5. Run `npm run mls:import` from a computer. It can take hours, and can be stopped and restarted. Sample homes are removed when it starts.
6. After that Vercel refreshes the listings every 8 hours (the rules require at least every 12). If a run fails, the reason is in `sync_state.last_error`.

## Before launch, with the broker
- Set the brokerage name and contact details in the settings
- Add the approved MLS Grid / OneKey logo (`NEXT_PUBLIC_MLS_LOGO_URL`)
- Replace the copyright section in `src/app/legal/page.tsx` with the two exact paragraphs from MLS Grid IDX rule 30
- Have the broker check the site against the MLS Grid IDX rules and OneKey's own rules, plus New York's Fair Housing Notice and Standard Operating Procedures links
- Use a paid map tile service (`NEXT_PUBLIC_TILE_URL`)

## Where things are
```
src/lib/mlsgrid.ts     the MLS sync and which homes may be shown
src/lib/search.ts      search and filters
src/lib/track.ts       activity history
src/app/               pages
src/components/        page parts
src/db/schema.ts       database tables
```
