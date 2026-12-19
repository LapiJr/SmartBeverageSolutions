# Vienna Konditorei website

A small, fast, bilingual website for Vienna Konditorei, a cafe on the Plaats in The Hague.

- Plain HTML, CSS and a little JavaScript. No framework, no build step.
- English at the root (`/`), Dutch in `/nl/`.
- Ready for Netlify, including Netlify Forms for the contact and job forms.
- An admin portal at `/admin/` for Mustafa: job applications, contact messages, the menu and
  the photos. See "Admin portal" below.
- The menu can be downloaded as a PDF (`/menu.pdf` and `/nl/menu.pdf`). It is made fresh from the
  current menu, so it always has the latest items and prices.

## Folder overview

```
/index.html, about.html, menu.html, contact.html, vacancies.html, privacy.html, thank-you.html, 404.html
/over-the-years.html (Vienna over the years, old photos)
/nl/index.html, over-ons.html, door-de-jaren.html, menu.html, contact.html, vacatures.html, privacy.html, bedankt.html
/css/style.css      all styling (colors, fonts and spacing are at the top)
/js/main.js         opening hours, mobile menu, language switch, small effects
/js/menu-data.js    the full menu with prices, in English and Dutch
/images/            all photos (placeholders for now)
/admin/             the admin portal (sign in page, styling and script)
/netlify/functions/ the small server part: login, menu and photo storage, form inbox, menu PDF
/package.json       lists what the server part needs (Netlify installs it by itself)
/netlify.toml       Netlify settings (function, security and cache headers)
/robots.txt, /sitemap.xml, /favicon.svg
```

## Admin portal

Go to `https://your-site/admin/`. Only one person can sign in: **Mustafa**.

| Tab | What you can do |
|---|---|
| Applications | Read every job application, open the CV, reply by email, delete |
| Messages | Read messages from the Contact page, reply by email, delete |
| Menu | Change prices and texts, add, move or delete items, groups and categories |
| Photos | Add, remove and reorder the home gallery photos and the old photos on the "Over the years" page (with year and caption); replace any other photo or go back to the original |
| Hours | Change the weekly opening hours and add special days such as holidays |
| Vacancies | Add, edit, close or delete job openings |
| Website | Switch the red announcement bar on or off, and edit the Home and About texts, including the owner story |
| Account | Change your own password |

Changes show on the website (and menu changes in the PDF) within about a minute. Nobody has to
touch any files.

### One time setup in Netlify

The portal needs the site to be deployed from GitHub (Option B below). Drag and drop does not
include the server part.

1. In Netlify open your site > *Site configuration* > *Environment variables* > *Add a variable*
   and add these two (tick "Contains secret values" if offered):

   | Key | Value |
   |---|---|
   | `ADMIN_PASSWORD_MUSTAFA` | a first password for Mustafa (make it long) |
   | `NETLIFY_API_TOKEN` | a personal access token, see step 2 |

2. The token lets the portal read the form submissions. Click your avatar (bottom left) >
   *User settings* > *Applications* > *Personal access tokens* > *New access token*. Give it a
   name such as "Vienna admin", copy the token and paste it as the value of `NETLIFY_API_TOKEN`.
3. Go to *Deploys* > *Trigger deploy* > *Deploy site* so the settings are picked up.
4. Open `/admin/`, sign in, and change your password under *Account*. From then on your own
   password is used and the first password from step 1 no longer works for your account.

### Good to know

- **Forgot a password?** Change `ADMIN_PASSWORD_MUSTAFA` in Netlify, then ask
  the developer to clear the saved password (in Netlify: *Blobs* > store `vienna` > key `auth`,
  delete it). Mustafa then signs in with the first password again.
- Ali no longer has access. If `ADMIN_PASSWORD_ALI` is still set in Netlify, delete it.
- The second account used to be called Marko. If `ADMIN_PASSWORD_MARKO` is still set in Netlify, delete it
  and add `ADMIN_PASSWORD_MUSTAFA` instead.
- After 5 wrong passwords an account is locked for 15 minutes. You stay signed in for 7 days.
- Deleting an application or message in the portal deletes it from Netlify too. Use this to keep
  to the privacy statement (applications: 4 weeks after a hiring round).
- The menu saved in the portal wins over `js/menu-data.js`. That file is only the starting menu.
  The same goes for the hours in `js/main.js` and the texts and jobs written in the HTML pages:
  they are the starting point, and what is saved in the portal wins.
- Special days show under the normal hours from two months before the date and disappear afterwards.
- Uploaded photos are stored by Netlify (Blobs), not in the `/images/` folder.
- Costs: all of this fits in Netlify's free plan for a cafe website.

## Instagram posts on the home page

The Instagram strip on the home page can show the newest posts of @vienna.konditorei. Until it is
connected (or if Instagram cannot be reached) it shows the photos `insta-1.jpg` to `insta-6.jpg`.

To connect it, once:

1. In the Instagram app, make @vienna.konditorei a professional account (business or creator):
   *Settings* > *Account type and tools*.
2. Go to [developers.facebook.com](https://developers.facebook.com), *My Apps* > *Create app*, and add
   the product **Instagram** with **API setup with Instagram login**.
3. Under *Generate access tokens*, add the account @vienna.konditorei and log in. If Meta asks for it,
   first add the account as an Instagram tester under *App roles* and accept the invite in the Instagram
   app (*Settings* > *Website permissions* / *Apps and websites*). Copy the access key it shows.
4. In the admin portal, open **Website** > **Instagram**, paste the key and click **Connect**.

Meta renames these menus now and then; the steps stay the same. The key lasts 60 days and the website
renews it automatically every week, so this is needed only once. New posts show on the website within
about 30 minutes. If Instagram ever refuses the key, the portal shows the error and the strip keeps the
last posts; connect again with a new key.

## Everyday changes

Most everyday changes (menu and photos) are now done in the admin portal. The notes below are for
changes in the files themselves.

### Change opening hours
The easy way is the **Hours** tab in the admin portal. The file below holds the starting hours.

Open `js/main.js`. At the top you will find `HOURS`. Change the times there and they update in the
footer of every page, on the home page, on the contact page, and in the Google data on the home page.

> The HTML also holds a static copy of the hours for the rare visitor without JavaScript.
> If you want that copy to match too, search the `.html` files for `19:00` and replace it.

### Change menu prices or items
The easy way is the **Menu** tab in the admin portal. The file below is the starting menu, used
until the menu is saved in the portal for the first time.

Open `js/menu-data.js`. Every item looks like this:

```js
{ "name": "Flat White", "price": 4.9, "desc": null }
```

- `price` is a number in euros, with a dot (`4.90` or `4.9`). Use `null` for "ask our staff".
- `desc` has an English (`en`) and a Dutch (`nl`) text, or is `null`.
- `"highlight": true` puts an item in a red box (like Bitterballen).

The menu page and the "A few favourites" block on the home page are built from this file in both
languages. The HTML pages also contain a copy of the menu so Google can read it; visitors always see the
version from `menu-data.js`. To change which items appear in "A few favourites", edit the
`data-menu-teaser` list in `index.html` and `nl/index.html`.

### Change colors or fonts
Open `css/style.css`. All colors (`--vienna-red`, `--ink`, `--paper` and so on), fonts and spacing are
defined at the top in `:root`.

### Use a real logo file
The logo is now text (`VIENNA` with `KONDITOREI` underneath). To use a file, save it as
`/images/logo.svg` and in every page replace

```html
<span class="logo-main">Vienna</span><span class="logo-sub">Konditorei</span>
```

with

```html
<img src="/images/logo.svg" alt="Vienna Konditorei" width="150" height="48">
```

(Use your editor's "find and replace in all files".)

## Images

Photos of Vienna are now in every spot on the website, except these, which still show a labelled
placeholder (a beige card with the file name and the ideal size):

- `about-team.jpg`: a photo of Ali, next to the owner story on the About page
- `home-owner.jpg`: a photo of Ali for the owner section on the home page (now the barista photo)
- `history-1.jpg` to `history-4.jpg`: old photos for the "Over the years" page

`gallery-4.jpg`, `about-terrace.jpg`, `insta-1.jpg` and `og-image.jpg` still use the two first photos (the
terrace and the coffee cup), which came from small screenshots. Full size versions would look sharper.

The easy way to change photos is the **Photos** tab in the admin portal. You can also replace each file in `/images/` with a real photo **using the same file name**, ideally at the size
below, saved as JPG at about 75 to 80 percent quality. Photos of your own cafe will look best. For
temporary stock photos, Unsplash works well (search terms are suggested).

| File | Ideal size (px) | Where | What to show (Unsplash search) |
|---|---|---|---|
| `hero-cafe.jpg` | 2400 x 1500 | Home, top | Coffee with a pastry, or the cafe interior ("coffee and cake table") |
| `home-owner.jpg` | 1200 x 1500 | Home, owner section | A photo of Ali (now the barista photo) |
| `highlight-pastries.jpg` | 900 x 1125 | Home, highlights | Pastries and cakes ("croissants bakery") |
| `highlight-coffee.jpg` | 900 x 1125 | Home, highlights | Specialty coffee ("flat white latte art") |
| `highlight-lunch.jpg` | 900 x 1125 | Home, highlights | Breakfast or lunch ("sourdough sandwich") |
| `gallery-1.jpg` | 1200 x 1600 (tall) | Home, gallery | Interior ("cafe interior wood") |
| `gallery-2.jpg` | 1200 x 1200 | Home, gallery | Cakes ("slice of cake") |
| `gallery-3.jpg` | 1200 x 1200 | Home, gallery | Coffee ("espresso pour") |
| `gallery-4.jpg` | 1800 x 1200 (wide) | Home, gallery | **Terrace** over the Hofvijver |
| `gallery-5.jpg` | 1200 x 1200 | Home, gallery | Sandwiches ("sandwich sourdough") |
| `gallery-6.jpg` | 1800 x 1200 (wide) | Home, gallery | Pastry counter ("pastry display") |
| `insta-1.jpg` to `insta-6.jpg` | 800 x 800 | Home, Instagram strip | Your own Instagram photos |
| `about-hero.jpg` | 2400 x 1030 (very wide) | About, top | Wide interior photo |
| `about-cakes.jpg` | 1200 x 1500 | About | Cakes in the counter |
| `about-coffee.jpg` | 1200 x 1500 | About | Barista at work |
| `about-terrace.jpg` | 1200 x 1500 | About | Terrace |
| `about-team.jpg` | 1200 x 1500 | About, the owner | A photo of Ali |
| `vacancies-team.jpg` | 1200 x 1500 | Vacancies | Team member at work |
| `contact-cafe.jpg` | 1200 x 1500 | Contact | Front of the cafe |
| `og-image.jpg` | 1200 x 630 | Shown when the site is shared on WhatsApp, Facebook etc. | Your best photo with some calm space |

**WebP:** every image already has `width`, `height` and lazy loading. To switch to WebP later, save
the photos as `.webp` and change `.jpg` to `.webp` in the HTML (find and replace).

## Deploy on Netlify

1. Create a free account at [netlify.com](https://www.netlify.com).
2. **Option A, drag and drop:** in Netlify go to *Sites*, then drag this whole folder onto the page
   that says "Drag and drop your site output folder here". The website works, but the admin portal,
   the PDF download and live menu changes do **not** (they need Option B).
   **Option B, connect GitHub (needed for the admin portal):** *Add new site* > *Import an existing project* >
   *GitHub* > choose this repository. Leave the build command empty and set the publish directory
   to `.` (this is already set in `netlify.toml`). Every change you push to GitHub then goes live
   automatically.
3. Netlify gives you an address like `something.netlify.app`. Under *Site configuration* > *Change
   site name* you can make it `viennakonditorei.netlify.app`.

> The site currently uses `https://viennakonditorei.netlify.app` as its address in the SEO tags,
> `sitemap.xml` and `robots.txt`. If your address is different (or once you connect your own
> domain), find and replace `https://viennakonditorei.netlify.app` in all files.

### Forms
Netlify finds the four forms automatically when the site is deployed:

| Form name | Page |
|---|---|
| `contact-en` | contact.html |
| `contact-nl` | nl/contact.html |
| `application-en` | vacancies.html |
| `application-nl` | nl/vacatures.html |

- **First time:** in Netlify go to *Site configuration* > *Forms* and click *Enable form detection*,
  then deploy the site again (Deploys > Trigger deploy).
- **See submissions:** open your site in Netlify and click *Forms*. Click a form name to see every
  message. Uploaded CVs can be downloaded from there.
- **Email notifications:** *Site configuration* > *Notifications* > *Emails and webhooks* >
  *Form submission notifications* > *Add notification* > *Email notification*. Choose the form (or
  "Any form") and fill in the email address that should receive them.
- Spam is filtered with a hidden honeypot field and Netlify's own spam filter.
- CVs can be up to 8 MB (Netlify's limit per form submission).
- Privacy: delete old applications in the Forms page as described in the privacy statement
  (4 weeks after a hiring round, or 1 year with permission).

### Connect your own domain (later)
1. In Netlify: *Domain management* > *Add a domain* > type your domain (for example
   `viennakonditorei.nl`).
2. Netlify shows which DNS records to add. Log in where you bought the domain and add them, or move
   the domain's nameservers to Netlify (Netlify explains both options step by step).
3. HTTPS is switched on automatically within an hour or so.
4. Replace `https://viennakonditorei.netlify.app` with your new address in all files and deploy.
5. Optional: add the site to [Google Search Console](https://search.google.com/search-console) and
   submit `https://yourdomain/sitemap.xml`.

## Placeholders still to fill in

- **Closing times:** Vienna opens at 08:00 every day. The closing times (Monday to Saturday 19:00,
  Sunday 18:00) are still an example. Change them in the Hours tab of the admin portal.
- **Email address:** none is shown. If you want one, add it in all pages (footer and contact page)
  and in the JSON-LD on both home pages.
- **Photos:** a photo of Ali for the About page, old photos for the "Over the years" page, and full
  size versions of the terrace and coffee cup photos (see "Images" above). Use the Photos tab in the
  admin portal.
- **Admin portal settings** in Netlify: `ADMIN_PASSWORD_MUSTAFA` and
  `NETLIFY_API_TOKEN` (see "Admin portal").
- **Short description of the cafe** on the home page (marked `PLACEHOLDER` in `index.html` and
  `nl/index.html`).
- **Vacancies:** the job titles, hours and descriptions, and the "What you can expect" list
  (`vacancies.html`, `nl/vacatures.html`).
- **Privacy statement:** marked as a draft. Add the legal company name and KvK number, the date, and
  have it checked.
- **Site address:** `https://viennakonditorei.netlify.app` (see Deploy).
- **Logo file** (optional), see "Use a real logo file".
