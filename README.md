# Garden Square Family Dentistry website

Static site in `public/`, served by a small Cloudflare Worker (`worker.js`, configured in `wrangler.jsonc`). Pushing to `main` deploys it.

## Pages
- `/` index.html
- `/services` services.html
- `/about` about.html
- `/new-patients` new-patients.html
- `/contact` contact.html
- `/cdcp` cdcp.html
- `/dental-implants` dental-implants.html
- `/emergency-dentist` emergency-dentist.html
- `/privacy-policy` privacy-policy.html
- 404.html is shown for missing pages (Cloudflare Workers static assets and GitHub Pages both pick it up)

## SEO included
- Unique title, meta description and canonical URL on every page
- Open Graph and Twitter share tags with a 1200x630 share image (`images/og-image.jpg`)
- Schema.org JSON-LD: `Dentist` (name, address, phone, email, services), `Person` for Dr. Hemant Seth, `BreadcrumbList`, and `FAQPage` on New Patients
- `sitemap.xml` and `robots.txt`
- Favicons, Apple touch icon and web manifest
- Descriptive image alt text and image dimensions set to avoid layout shift

## After deploying
1. Add the site in Google Search Console (Domain property for gardensquarefamilydentistry.ca, verify with a DNS TXT record in Cloudflare).
2. Submit `https://gardensquarefamilydentistry.ca/sitemap.xml` under Sitemaps.
3. Use URL Inspection on the home page and click Request Indexing.
4. Set up or claim the Google Business Profile with the exact same name, address and phone as the site. This drives the map results for "dentist near me".
5. Test the structured data at https://search.google.com/test/rich-results

## To update
- Hours and address live in each page's JSON-LD block, the footer, and the Contact page. Update all three if they change.
- If the domain is different, find and replace `https://gardensquarefamilydentistry.ca` in all files.
- The appointment form posts to `/api/appointment` on the site itself. `worker.js` emails each request to info@gardensquarefamilydentistry.com through Cloudflare Email Routing, sent from website@gardensquarefamilydentistry.ca. Email Routing must stay enabled on the .ca zone, and info@ must stay a verified destination address in the Client Marketing account.
