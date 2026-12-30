# PriceRealEstateRight.com: home search (OneKey MLS)

Zillow-style home search for Queens, New York City and Nassau County. The guessing game is a separate site at PriceRealEstateRight.games, with its own code and database.

**Built with:** Next.js, PostgreSQL, Drizzle, Tailwind, Leaflet maps.

## What works now (part 1)
- Search by neighborhood, address, ZIP or MLS number, with suggestions
- For sale, for rent and sold; filters for price, beds, baths, home type, size, monthly charges, days listed and keyword
- Map with price pins; moving the map updates the list
- Listing pages with photo gallery, facts, map, similar homes, and a tour request or question form
- Accounts with password reset, saved homes, saved searches and past requests
- OneKey MLS homes through Realtyna: Queens, Brooklyn, Bronx, Manhattan, Staten Island and Nassau, plus a year of sales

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

## OneKey MLS homes (Realtyna)
- Keys: `REALTYNA_CLIENT_ID`, `REALTYNA_CLIENT_SECRET`, `REALTYNA_API_KEY` in Vercel. They come from the API Key page of the RealtyFeed dashboard.
- The first import runs inside the Vercel build. After that the homes refresh every 4 hours (`vercel.json`).
- **Real homes are private at first.** Only signed-in agents and admins see them. To show everyone, set `LISTINGS_LIVE=1` and redeploy. The samples are deleted then.
- If a refresh fails, the reason is in `sync_state.last_error`.

## Before launch, with the broker
- Set the brokerage name and contact details in the settings
- Get written confirmation that OneKey approved this web address for the feed
- Add the approved OneKey logo (`NEXT_PUBLIC_MLS_LOGO_URL`)
- Replace the copyright section in `src/app/legal/page.tsx` with the two exact paragraphs from the IDX rules
- Have the broker check the site against OneKey's IDX rules, plus New York's Fair Housing Notice and Standard Operating Procedures links
- Use a paid map tile service (`NEXT_PUBLIC_TILE_URL`)

## Where things are
```
src/lib/mls.ts         the MLS sync and which homes may be shown
src/lib/search.ts      search and filters
src/lib/track.ts       activity history
src/app/               pages
src/components/        page parts
src/db/schema.ts       database tables
```
