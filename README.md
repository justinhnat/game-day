# Game Day
Personal sports dashboard for Philly and Penn State teams: quick talking points, live scores,
schedules and standings. Installable PWA using ESPN data.
No build step, no keys, $0.

Run locally:  `python3 -m http.server 8000` then open http://localhost:8000
Deploy:       Vercel, linked to this repo
Phone:        open the deployed URL, Share > Add to Home Screen

Data comes from ESPN's unofficial endpoints, which can change without notice.
All of that lives in `espn.js`. Favorites are saved on the device.
