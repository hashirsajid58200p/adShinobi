# Fixed 30-Site Test Matrix

Used for Phase 1 regression verification (no breakage) and Phase 2 benchmarking against uBlock Origin Lite (requests blocked, visible ads, breakage, load time).

| # | Category | Site | URL | What to verify |
| :-: | :--- | :--- | :--- | :--- |
| 1 | News | The Guardian | https://www.theguardian.com/international | Display ads blocked, articles readable, no broken layout |
| 2 | News | CNN | https://www.cnn.com/ | Banner/video ads blocked, article navigation works |
| 3 | News | BBC News | https://www.bbc.com/news | Ads blocked, media/articles load cleanly |
| 4 | News | Forbes | https://www.forbes.com/ | Ads blocked without anti-adblock lockout |
| 5 | News | The Verge | https://www.theverge.com/ | Display/sponsored units blocked, scroll intact |
| 6 | News | TechCrunch | https://techcrunch.com/ | Display ads blocked, article links work |
| 7 | Video & Streaming | YouTube | https://www.youtube.com/ | Video playback works, Shorts/ad filters work |
| 8 | Video & Streaming | Twitch | https://www.twitch.tv/ | Live stream player loads and plays, chat works |
| 9 | Video & Streaming | Vimeo | https://vimeo.com/ | Embedded/main HTML5 video plays without controls breaking |
| 10 | Video & Streaming | Dailymotion | https://www.dailymotion.com/ | Video player loads and plays |
| 11 | Video & Streaming | IMDb | https://www.imdb.com/ | Trailers play, banner ads blocked, poster grids intact |
| 12 | Search | Google Search | https://www.google.com/search?q=weather | Sponsored/AI Overview toggles work, organic links open cleanly |
| 13 | Search | Bing | https://www.bing.com/search?q=weather | Sponsored/Copilot toggles work, results clickable |
| 14 | Search | DuckDuckGo | https://duckduckgo.com/?q=weather | Results load cleanly, no broken navigation |
| 15 | Social | Reddit | https://www.reddit.com/r/programming/ | Promoted hidden, comments/expandos/links work |
| 16 | Social | X (Twitter) | https://x.com/ | Timeline loads, promoted hidden, external links open |
| 17 | Social | Instagram | https://www.instagram.com/ | Feed loads, navigation & media viewers intact |
| 18 | Social | LinkedIn | https://www.linkedin.com/ | Feed/jobs load, login/navigation intact |
| 19 | Social | Bluesky | https://bsky.app/ | Public feed loads, links and media intact |
| 20 | Social | Pinterest | https://www.pinterest.com/ | Pin grid intact (not misclassified as ads) |
| 21 | Shopping | Amazon | https://www.amazon.com/ | Search, product gallery, cart & checkout buttons work |
| 22 | Shopping | eBay | https://www.ebay.com/ | Search, listings, image zoom & cart work |
| 23 | Shopping | Walmart | https://www.walmart.com/ | Product pages load, no CMP/anti-bot lockout |
| 24 | Shopping | Best Buy | https://www.bestbuy.com/ | Category/product pages & add-to-cart work |
| 25 | Utility / Ad-Heavy | Speedtest by Ookla | https://www.speedtest.net/ | Ads blocked, "Go" speed test runs without JS errors |
| 26 | Utility / Ad-Heavy | Weather.com | https://weather.com/ | Forecast loads cleanly, banner/taboola ads blocked |
| 27 | Utility / Ad-Heavy | Fandom (Wikia) | https://minecraft.fandom.com/wiki/Minecraft_Wiki | Heavy display/sticky video ads blocked, wiki readable |
| 28 | Bank Login | Chase (Sign-in page) | https://secure.chase.com/web/auth/dashboard | Login form, scripts, security checks & links load without breakage |
| 29 | OAuth Sign-In | GitHub OAuth / Sign-in | https://github.com/login | Sign-in & OAuth popup/redirect flows work without being blocked |
| 30 | Payment Checkout | Stripe Checkout Demo | https://checkout.stripe.dev/ | Interactive checkout form, card iframe & submit button work cleanly |

## Ad-Block & Anti-Adblock Test Suites (Supplementary Benchmarks)
- https://adblock-tester.com/ (baseline v1.0.0: **61 / 100**)
- https://canyoublockit.com/extreme-test/ (baseline v1.0.0: **5/84** requests blocked, 6 large ad images visible)
- https://abpvn.com/test/ or https://blockads.fivefilters.org/ (anti-adblock detector check for Phase 2)
